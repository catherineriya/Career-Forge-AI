"""
Seeder script for Verbal Ability:
Inserts/updates all 8 sections and 49 topics, passages, and questions from verbal_complete_bank.json.
Idempotent and safe to run multiple times.
"""
import asyncio
import json
import os
import re
from datetime import datetime, timezone
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload

from app.db.database import AsyncSessionLocal
from app.models.content import Subject, Topic, Lesson, Question, QuestionOption, Passage, QuestionType, DifficultyLevel
from app.data.curriculum import SUBJECTS_DATA

def normalize_text(text: str) -> str:
    return re.sub(r'\s+', ' ', text.strip().lower())

async def seed_verbal():
    print("🚀 Seeding Verbal Ability Curriculum, Passages & Question Bank...")
    bank_path = os.path.join(os.path.dirname(__file__), "verbal_complete_bank.json")
    if not os.path.exists(bank_path):
        print(f"Error: {bank_path} does not exist. Run build_verbal_complete.py first.")
        return

    with open(bank_path, "r", encoding="utf-8") as f:
        bank_data = json.load(f)

    async with AsyncSessionLocal() as session:
        # 1. Fetch Subject "Verbal Ability"
        subj_res = await session.execute(select(Subject).where(Subject.name == "Verbal Ability"))
        subject = subj_res.scalar_one_or_none()
        if not subject:
            print("Subject 'Verbal Ability' not found. Creating it...")
            subject = Subject(
                name="Verbal Ability",
                category="APTITUDE",
                icon="📝",
                description="Strengthen technical business communication, vocabulary depth, grammar rules, reading comprehension, and written rhetoric across 8 core sections.",
                order_index=2
            )
            session.add(subject)
            await session.flush()

        # 2. Seed all 49 topics and map sections
        existing_topics_res = await session.execute(
            select(Topic).where(Topic.subject_id == subject.id)
        )
        existing_topics = {t.name.strip().lower(): t for t in existing_topics_res.scalars().all()}

        # Read sections and topics from curriculum data
        verbal_curriculum = next((s for s in SUBJECTS_DATA if s["name"] == "Verbal Ability"), None)
        topic_map = {}
        if verbal_curriculum:
            for idx, item in enumerate(verbal_curriculum["topics"]):
                if len(item) == 3:
                    tname, tdesc, tsec = item
                else:
                    tname, tdesc = item
                    tsec = None

                norm_name = tname.strip().lower()
                if norm_name in existing_topics:
                    t = existing_topics[norm_name]
                    if tsec and t.section != tsec:
                        t.section = tsec
                    topic_map[tname] = t
                    topic_map[norm_name] = t
                else:
                    t = Topic(
                        subject_id=subject.id,
                        name=tname,
                        description=tdesc,
                        section=tsec,
                        order_index=idx
                    )
                    session.add(t)
                    await session.flush()
                    existing_topics[norm_name] = t
                    topic_map[tname] = t
                    topic_map[norm_name] = t

        await session.commit()
        print(f"✅ Synced {len(topic_map)} verbal topics with sections in PostgreSQL.")

        # 3. Seed Passages
        passages_data = bank_data.get("passages", [])
        passage_map = {} # title -> Passage
        for p_info in passages_data:
            p_title = p_info["title"].strip()
            p_res = await session.execute(select(Passage).where(Passage.title == p_title))
            existing_p = p_res.scalar_one_or_none()
            if not existing_p:
                top_obj = topic_map.get(p_info.get("topic", "").strip().lower())
                passage = Passage(
                    title=p_title,
                    content=p_info["content"],
                    topic_id=top_obj.id if top_obj else None
                )
                session.add(passage)
                await session.flush()
                passage_map[p_title] = passage
                print(f"  Created Passage: '{p_title}' (ID: {passage.id})")
            else:
                passage_map[p_title] = existing_p

        await session.commit()
        print(f"✅ Synced {len(passage_map)} reading comprehension & cloze passages.")

        # 4. Existing question text deduplication
        existing_q_res = await session.execute(select(Question.text))
        existing_texts = {normalize_text(txt) for txt in existing_q_res.scalars().all() if txt}

        # 5. Insert questions
        questions_data = bank_data.get("questions", [])
        inserted = 0
        skipped = 0

        for q_item in questions_data:
            q_text = q_item["text"].strip()
            norm_q = normalize_text(q_text)
            if norm_q in existing_texts:
                skipped += 1
                continue

            topic_name = q_item.get("topic", "").strip()
            top_obj = topic_map.get(topic_name) or topic_map.get(topic_name.lower())
            if not top_obj:
                print(f"Warning: Topic '{topic_name}' not found for question, skipping.")
                continue

            passage_title = q_item.get("passage_title")
            passage_obj = passage_map.get(passage_title.strip()) if passage_title else None

            # Difficulty enum
            diff_str = q_item.get("difficulty", "MEDIUM").upper()
            try:
                diff_enum = DifficultyLevel[diff_str]
            except KeyError:
                diff_enum = DifficultyLevel.MEDIUM

            irt_diff = float(q_item.get("irt", 0.0))
            explanation = q_item.get("explanation", "")

            q = Question(
                topic_id=top_obj.id,
                passage_id=passage_obj.id if passage_obj else None,
                text=q_text,
                question_type=QuestionType.MCQ,
                difficulty=diff_enum,
                explanation=explanation,
                points=1,
                irt_difficulty=irt_diff
            )
            session.add(q)
            await session.flush()

            for idx, opt in enumerate(q_item.get("options", [])):
                o = QuestionOption(
                    question_id=q.id,
                    text=opt["text"],
                    is_correct=opt.get("is_correct", False),
                    order_index=idx
                )
                session.add(o)

            existing_texts.add(norm_q)
            inserted += 1

        await session.commit()
        print(f"🎉 Verbal Ability Seeding Complete: {inserted} questions inserted, {skipped} skipped.")

if __name__ == "__main__":
    asyncio.run(seed_verbal())
