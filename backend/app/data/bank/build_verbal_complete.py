"""
Comprehensive Verbal Ability Question Bank Generator.
Covers 8 Sections, 49 Topics, Passages, Cloze Tests, Reasoning, and Written Communication.
"""
import json
import os

SECTIONS = {
    "Grammar": [
        "Tenses",
        "Articles",
        "Prepositions",
        "Subject-Verb Agreement",
        "Parts of Speech",
        "Active and Passive Voice",
        "Direct and Indirect Speech",
        "Conjunctions",
        "Modals",
        "Conditional Sentences",
    ],
    "Vocabulary": [
        "Synonyms",
        "Antonyms",
        "One-Word Substitution",
        "Idioms and Phrases",
        "Homonyms and Homophones",
        "Commonly Confused Words",
        "Word Usage",
        "Phrasal Verbs",
    ],
    "Reading Comprehension": [
        "Passage-Based Questions",
        "Main Idea Identification",
        "Finding Specific Information",
        "Inference-Based Questions",
        "Author's Tone and Purpose",
        "Contextual Vocabulary",
    ],
    "Sentence Correction and Formation": [
        "Error Spotting",
        "Sentence Improvement",
        "Sentence Completion",
        "Sentence Rearrangement",
        "Fill in the Blanks",
        "Phrase Replacement",
    ],
    "Verbal Reasoning": [
        "Para Jumbles",
        "Para Completion",
        "Logical Sequence of Sentences",
        "Statement and Assumption",
        "Statement and Conclusion",
        "Course of Action",
    ],
    "Cloze Test": [
        "Single-Blank Cloze Test",
        "Multiple-Blank Cloze Test",
        "Contextual Word Selection",
        "Grammar-Based Blanks",
    ],
    "Paragraph and Text Completion": [
        "Paragraph Completion",
        "Missing Sentence Identification",
        "Sentence Insertion",
        "Paragraph Coherence",
    ],
    "Written Communication": [
        "Email Writing",
        "Sentence Rewriting",
        "Formal and Informal Communication",
        "Grammar and Clarity in Writing",
        "Short Paragraph Writing",
    ],
}

TOPIC_DESCRIPTIONS = {
    # Grammar
    "Tenses": "Mastery of past, present, future tenses, perfect aspects, and sequence of tenses in complex sentences.",
    "Articles": "Rules governing definite (the) and indefinite (a/an) articles, including exceptions and omissions.",
    "Prepositions": "Prepositions of time, place, direction, and idiomatic prepositional phrases.",
    "Subject-Verb Agreement": "Singular/plural subject alignment with verbs across collective nouns, indefinite pronouns, and compound subjects.",
    "Parts of Speech": "Identification and functional syntax of nouns, pronouns, adjectives, verbs, adverbs, gerunds, and participles.",
    "Active and Passive Voice": "Transformation between active and passive constructions across tenses and imperative forms.",
    "Direct and Indirect Speech": "Reporting speech with correct backshifting of tenses, pronoun shifts, and time/place modifiers.",
    "Conjunctions": "Coordinating, subordinating, and correlative conjunctions uniting compound and complex sentences.",
    "Modals": "Auxiliary modal verbs expressing necessity, probability, obligation, permission, and ability.",
    "Conditional Sentences": "Zero, first, second, third, and mixed conditional structures expressing hypotheses and consequences.",
    
    # Vocabulary
    "Synonyms": "High-frequency placement vocabulary words and their exact context-appropriate equivalents.",
    "Antonyms": "Identifying antonyms with nuanced distinctions in formal and professional prose.",
    "One-Word Substitution": "Concise single-word replacements for elaborate phrases, descriptions, and concepts.",
    "Idioms and Phrases": "Figurative expressions, workplace idioms, and their precise contextual applications.",
    "Homonyms and Homophones": "Differentiating words with identical pronunciation or spelling but divergent meanings.",
    "Commonly Confused Words": "Distinguishing easily conflated word pairs (e.g., affect/effect, imply/infer, principal/principle).",
    "Word Usage": "Deploying vocabulary with grammatical accuracy, tone alignment, and stylistic precision.",
    "Phrasal Verbs": "Verb-preposition/particle combinations with idiomatic meanings in technical and business contexts.",
    
    # Reading Comprehension
    "Passage-Based Questions": "Synthesizing arguments, answering factual and analytical queries from sustained texts.",
    "Main Idea Identification": "Isolating the primary thesis, overarching theme, and central claim of a passage.",
    "Finding Specific Information": "Locating explicit evidence, empirical data, and targeted claims within structured prose.",
    "Inference-Based Questions": "Drawing logical deductions and implicit conclusions supported by passage evidence.",
    "Author's Tone and Purpose": "Analyzing rhetorical posture, authorial attitude (objective, critical, analytical), and underlying objective.",
    "Contextual Vocabulary": "Deciphering word meanings derived from textual context rather than dictionary definition alone.",
    
    # Sentence Correction
    "Error Spotting": "Detecting grammatical flaws, misplaced modifiers, faulty parallelism, and dangling participles.",
    "Sentence Improvement": "Refining awkward or non-standard constructions into elegant, grammatically sound prose.",
    "Sentence Completion": "Selecting single or multi-blank words that best satisfy semantic and syntactic demands.",
    "Sentence Rearrangement": "Reconstructing fragmented sentence components into logically cohesive and grammatical units.",
    "Fill in the Blanks": "Contextual blank completion assessing lexical precision and tone consistency.",
    "Phrase Replacement": "Substituting highlighted clauses with grammatically accurate and idiomatic alternatives.",
    
    # Verbal Reasoning
    "Para Jumbles": "Ordering scrambled sentences into a coherent paragraph using discourse markers and pronoun antecedents.",
    "Para Completion": "Selecting the logically inevitable closing sentence that synthesizes a paragraph's argument.",
    "Logical Sequence of Sentences": "Arranging chronological or deductive propositions into a sound argumentative progression.",
    "Statement and Assumption": "Identifying unstated premises presupposed by an explicit argument or assertion.",
    "Statement and Conclusion": "Determining deductions that follow with logical necessity from given premises.",
    "Course of Action": "Evaluating practical, proportionate, and effective policy responses to real-world workplace scenarios.",
    
    # Cloze Test
    "Single-Blank Cloze Test": "Contextual paragraph blank completion testing discourse continuity and vocabulary.",
    "Multiple-Blank Cloze Test": "Filling multiple blanks in sustained prose while balancing semantic coherence across all gaps.",
    "Contextual Word Selection": "Evaluating nuanced choices where several options share similar meanings but differ in tone.",
    "Grammar-Based Blanks": "Resolving passage blanks specifically governed by syntactic constraints, prepositions, and verb tenses.",
    
    # Paragraph Completion
    "Paragraph Completion": "Supplying the vital sentence that unifies the premises of an argumentative paragraph.",
    "Missing Sentence Identification": "Pinpointing where an essential transition or supporting premise was omitted from a passage.",
    "Sentence Insertion": "Determining the optimal target position ([1], [2], [3], [4]) for inserting a new supporting sentence.",
    "Paragraph Coherence": "Detecting the out-of-place or irrelevant sentence that disrupts thematic cohesion.",
    
    # Written Communication
    "Email Writing": "Professional email drafting, subject-line engineering, executive tone, and actionable closings.",
    "Sentence Rewriting": "Transforming verbose, passive, or ambiguous phrasing into concise, active, and punchy prose.",
    "Formal and Informal Communication": "Discerning appropriate register, corporate etiquette, and stakeholder-aligned phrasing.",
    "Grammar and Clarity in Writing": "Eliminating corporate jargon, redundancy, syntactic ambiguity, and nominalizations.",
    "Short Paragraph Writing": "Synthesizing structured arguments using topic sentences, evidence, and clear transitions.",
}

print("Section and topic configurations initialized.")

def build_questions():
    bank = []
    passages = []

    def add_q(section, topic, difficulty, irt, text, correct, wrongs, explanation, passage_title=None):
        opts = [{"text": correct, "is_correct": True}] + [{"text": w, "is_correct": False} for w in wrongs[:3]]
        # deterministic order for consistency
        bank.append({
            "section": section,
            "topic": topic,
            "difficulty": difficulty,
            "irt": irt,
            "text": text,
            "options": opts,
            "explanation": explanation,
            "passage_title": passage_title
        })

    # =========================================================================
    # SECTION 1: GRAMMAR (10 Topics)
    # =========================================================================
    
    # 1. Tenses
    tenses_data = [
        ("By the time the engineering team _____ the system architecture, the project deadline had already passed.",
         "finalized", ["finalizes", "has finalized", "had finalized"],
         "In past time clauses with 'by the time', the simple past ('finalized') is paired with the past perfect ('had passed') in the main clause.",
         "MEDIUM", 0.2),
        ("If the deployment pipeline _____ earlier, we would not have suffered this outage.",
         "had been automated", ["was automated", "would be automated", "has been automated"],
         "Third conditional requires 'had + past participle' in the if-clause to discuss hypothetical past outcomes.",
         "HARD", 0.9),
        ("The research lab _____ generative AI models since early 2021.",
         "has been evaluating", ["is evaluating", "was evaluating", "had evaluated"],
         "Present perfect continuous ('has been evaluating') denotes an ongoing activity that began in the past and continues into the present.",
         "EASY", -0.6),
        ("When the incident response commander arrived, the database engineers _____ the replicas for three hours.",
         "had been restoring", ["have been restoring", "were restoring", "restored"],
         "Past perfect continuous ('had been restoring') highlights an activity that was already in progress before another specified past event.",
         "MEDIUM", 0.4),
        ("Next Friday at this hour, our senior team _____ the candidate for the principal architect position.",
         "will be interviewing", ["interviews", "will interview", "has interviewed"],
         "Future continuous ('will be interviewing') indicates an action that will be in progress at a specific moment in the future.",
         "EASY", -0.4),
        ("Hardly had the lead engineer initiated the patch _____ the server rebooted.",
         "when", ["than", "then", "that"],
         "Correlative time conjunction 'Hardly had... when' connects sequential rapid past actions.",
         "HARD", 0.8),
        ("The company _____ its quarterly revenue forecast twice already this fiscal year.",
         "has revised", ["revised", "had revised", "is revising"],
         "Present perfect ('has revised') is used with 'already' to indicate an action occurring at an unspecified time prior to the present moment.",
         "EASY", -0.7),
        ("By December, the artificial intelligence department _____ its pilot for two full years.",
         "will have been running", ["will run", "is running", "has run"],
         "Future perfect continuous expresses duration up to a future reference point.",
         "HARD", 1.1),
        ("Unless the microservice _____ within the timeout window, the orchestrator triggers a circuit breaker.",
         "responds", ["responded", "will respond", "would respond"],
         "In present conditional/temporal clauses introduced by 'unless', use simple present tense, not future tense.",
         "MEDIUM", 0.1),
        ("The software architect recalled that the legacy daemon _____ deprecated two versions prior.",
         "had been", ["has been", "was being", "is"],
         "Sequence of tenses requires past perfect for an event completed before another past event.",
         "MEDIUM", 0.3),
    ]
    for text, c, w, exp, diff, irt in tenses_data:
        add_q("Grammar", "Tenses", diff, irt, text, c, w, exp)

    # 2. Articles
    articles_data = [
        ("The senior developer recommended using _____ European standard for cryptographic key storage.",
         "a", ["an", "the", "no article"],
         "'European' begins with a consonant sound (/jʊər/), hence takes the indefinite article 'a', not 'an'.",
         "EASY", -0.5),
        ("_____ honesty demonstrated by the security auditor during the breach investigation was exemplary.",
         "The", ["An", "A", "No article"],
         "Specific or defined instances of abstract nouns take the definite article 'The'.",
         "EASY", -0.7),
        ("She graduated with _____ Master of Science in Distributed Computing from Cambridge.",
         "a", ["an", "the", "no article"],
         "'Master' begins with a consonant sound, so it takes the indefinite article 'a'.",
         "MEDIUM", 0.1),
        ("Mount Everest is the highest mountain on Earth, while _____ Himalayas constitute a massive mountain system.",
         "the", ["a", "an", "no article"],
         "Individual mountain peaks take zero article ('Mount Everest'), while mountain ranges take 'the' ('the Himalayas').",
         "HARD", 0.7),
        ("He was appointed _____ lead architect of the platform engineering team.",
         "no article", ["the", "a", "an"],
         "Verbs of appointing, electing, or making often take a predicative noun denoting a unique office without an article.",
         "HARD", 1.0),
        ("_____ higher the network throughput, the lower the perceived latency for client requests.",
         "The", ["A", "An", "No article"],
         "Parallel increase constructions use the correlative structure 'The [comparative]..., the [comparative]...'.",
         "MEDIUM", 0.3),
        ("It took _____ hour and a half to recover the corrupt cache partition.",
         "an", ["a", "the", "no article"],
         "'Hour' begins with a silent 'h' and vowel sound /aʊər/, requiring 'an'.",
         "EASY", -0.8),
        ("He is _____ alumnus of the Indian Institute of Technology.",
         "an", ["a", "the", "no article"],
         "'Alumnus' begins with a vowel sound, taking 'an'.",
         "EASY", -0.6),
        ("She was invited as _____ guest of honour at the annual tech symposium.",
         "the", ["a", "an", "no article"],
         "The specific, singular recognized role in this formal context takes 'the'.",
         "MEDIUM", 0.2),
        ("_____ copper is a widely used ductile metal in electronic circuit manufacturing.",
         "No article", ["The", "A", "An"],
         "Uncountable material nouns used in a general sense take no article.",
         "MEDIUM", 0.5),
    ]
    for text, c, w, exp, diff, irt in articles_data:
        add_q("Grammar", "Articles", diff, irt, text, c, w, exp)

    # 3. Prepositions
    prep_data = [
        ("The compliance officer asked the engineering staff to adhere strictly _____ company data protocols.",
         "to", ["with", "by", "on"],
         "'Adhere' collocated with the preposition 'to' (adhere to rules/protocols).",
         "EASY", -0.8),
        ("The new cloud storage tier is compatible _____ all modern POSIX filesystem drivers.",
         "with", ["to", "for", "against"],
         "'Compatible' takes the preposition 'with'.",
         "EASY", -0.7),
        ("The junior engineer was absolved _____ all blame following the independent code audit.",
         "from", ["of", "with", "against"],
         "One is absolved 'of' or 'from' blame/responsibility; here 'from' is standard for clearing charges.",
         "HARD", 0.9),
        ("Our team was congratulated _____ successfully delivering the multi-region failover cluster.",
         "on", ["for", "about", "with"],
         "The verb 'congratulate' takes 'on' (congratulate someone on an achievement).",
         "MEDIUM", 0.2),
        ("The revised privacy policy is not conducive _____ maintaining user anonymity.",
         "to", ["for", "with", "in"],
         "'Conducive' is idiomatically followed by 'to'.",
         "MEDIUM", 0.4),
        ("The company entered _____ an agreement with three independent logistics vendors.",
         "into", ["in", "upon", "no preposition"],
         "'Enter into' means to formally begin or conclude an agreement, treaty, or partnership.",
         "HARD", 0.8),
        ("She has been working on this machine learning research _____ 2022.",
         "since", ["for", "from", "in"],
         "'Since' denotes a specific starting point in the past for ongoing actions.",
         "EASY", -0.9),
        ("Divide the server configuration tasks _____ the three site reliability engineers.",
         "among", ["between", "within", "amidst"],
         "'Among' is used when distributing or referring to more than two individual entities.",
         "EASY", -0.6),
        ("The distributed ledger is immune _____ unauthorized tampering due to cryptographic hash chains.",
         "to", ["from", "against", "with"],
         "'Immune' takes the preposition 'to' (immune to disease, immune to tampering).",
         "MEDIUM", 0.3),
        ("The customer satisfaction index was inversely proportional _____ the checkout latency.",
         "to", ["with", "from", "for"],
         "'Proportional' and 'inversely proportional' take 'to'.",
         "MEDIUM", 0.1),
    ]
    for text, c, w, exp, diff, irt in prep_data:
        add_q("Grammar", "Prepositions", diff, irt, text, c, w, exp)

    # 4. Subject-Verb Agreement
    sva_data = [
        ("Neither the product manager nor the development leads _____ present at the incident debrief.",
         "were", ["was", "is", "are being"],
         "When compound subjects are connected by 'neither... nor', the verb agrees with the closer subject ('leads' -> 'were').",
         "MEDIUM", 0.3),
        ("A cluster of high-performance GPU nodes _____ provisioned for model fine-tuning.",
         "was", ["were", "are", "have been"],
         "The head noun of the subject is the singular collective noun 'cluster', which requires a singular verb 'was'.",
         "MEDIUM", 0.2),
        ("The lead architect, along with his entire backend team, _____ relocated to the new innovation campus.",
         "has", ["have", "are", "were"],
         "Parenthetical phrases like 'along with', 'as well as', and 'together with' do not change the number of the primary subject ('lead architect' -> 'has').",
         "HARD", 0.8),
        ("Each of the test cases _____ evaluated against strict boundary condition requirements.",
         "is", ["are", "were", "have been"],
         "'Each' is an indefinite pronoun that takes a singular verb ('is').",
         "EASY", -0.5),
        ("Ten thousand dollars _____ allocated for our annual developer tooling budget.",
         "was", ["were", "are", "have been"],
         "Sums of money, periods of time, and distances treated as single total quantities take singular verbs.",
         "EASY", -0.4),
        ("The quality assurance team _____ divided in their assessments of the candidate release build.",
         "were", ["was", "is", "has been"],
         "When members of a collective noun act individually or disagree, a plural verb ('were divided') is used.",
         "HARD", 0.9),
        ("Physics _____ one of the fundamental disciplines informing electrical and quantum engineering.",
         "is", ["are", "were", "have been"],
         "Nouns ending in '-ics' representing single branches of knowledge (Physics, Mathematics) take singular verbs.",
         "EASY", -0.7),
        ("Either the distributed database or its background ingestion pipelines _____ memory exhaustion.",
         "cause", ["causes", "has caused", "is causing"],
         "With 'either... or', the verb matches the nearest subject ('pipelines' -> 'cause').",
         "MEDIUM", 0.4),
        ("Many a candidate _____ failed to solve the dynamic programming problem within the time limit.",
         "has", ["have", "are", "were"],
         "The construction 'Many a + singular noun' grammatically takes a singular verb ('has').",
         "HARD", 1.2),
        ("The number of production outages _____ dropped significantly since implementing automated testing.",
         "has", ["have", "are", "were"],
         "'The number of' takes a singular verb ('has'), in contrast to 'a number of' which takes a plural verb.",
         "MEDIUM", 0.5),
    ]
    for text, c, w, exp, diff, irt in sva_data:
        add_q("Grammar", "Subject-Verb Agreement", diff, irt, text, c, w, exp)

    # 5. Parts of Speech
    pos_data = [
        ("Identify the part of speech of the word 'fast' in: 'The engineer executed a fast recovery of the cluster.'",
         "Adjective", ["Adverb", "Noun", "Verb"],
         "'Fast' modifies the noun 'recovery', making it an adjective.",
         "EASY", -0.7),
        ("Identify the part of speech of 'running' in: 'Running daily diagnostic checks prevents silent data corruption.'",
         "Gerund", ["Participle", "Infinitive", "Finite Verb"],
         "'Running' functions as the noun subject of the sentence, which characterizes a gerund.",
         "MEDIUM", 0.3),
        ("In the sentence 'She worked exceptionally hard on the optimization pass', what is 'exceptionally'?",
         "Adverb modifying an adverb", ["Adverb modifying a verb", "Adjective modifying a noun", "Conjunction"],
         "'Exceptionally' is an adverb of degree modifying another adverb ('hard').",
         "HARD", 0.8),
        ("Identify the function of 'since' in: 'Since the memory leak remained unresolved, the service crashed again.'",
         "Subordinating conjunction", ["Preposition", "Adverb", "Interjection"],
         "'Since' introduces a dependent causal clause containing a subject and finite verb, functioning as a subordinating conjunction.",
         "MEDIUM", 0.4),
        ("In 'The company launched an all-out effort to contain the leak', what is 'all-out'?",
         "Compound adjective", ["Compound noun", "Adverbial particle", "Phrasal verb"],
         "'All-out' modifies the noun 'effort', functioning as a compound adjective.",
         "EASY", -0.4),
        ("Identify the grammatical role of 'himself' in: 'The CTO himself conducted the architectural audit.'",
         "Intensive (Emphatic) pronoun", ["Reflexive pronoun", "Relative pronoun", "Demonstrative pronoun"],
         "An intensive pronoun emphasizes an antecedent noun ('CTO') and can be removed without altering the sentence syntax.",
         "HARD", 0.9),
        ("In the sentence 'Both candidates were found suitable', what is 'Both'?",
         "Indefinite pronoun", ["Coordinating conjunction", "Relative pronoun", "Adverb of quantity"],
         "'Both' stands independently as the subject of the passive verb, functioning as a pronoun.",
         "MEDIUM", 0.2),
        ("Identify the part of speech of 'well' in: 'The model generalized remarkably well on unseen datasets.'",
         "Adverb", ["Adjective", "Noun", "Interjection"],
         "'Well' modifies the verb 'generalized', answering 'how' the model performed.",
         "EASY", -0.6),
        ("In 'The team waited outside until the security sirens ceased', what is 'outside'?",
         "Adverb of place", ["Preposition", "Noun", "Adjective"],
         "'Outside' modifies the verb 'waited' and does not take a direct object, functioning as an adverb.",
         "MEDIUM", 0.5),
        ("In 'Notwithstanding the budgetary constraints, the project was delivered on schedule', what is 'Notwithstanding'?",
         "Preposition", ["Subordinating conjunction", "Adverbial modifier", "Gerund"],
         "'Notwithstanding' here takes a noun phrase ('the budgetary constraints') as its object, functioning as a preposition meaning 'in spite of'.",
         "HARD", 1.1),
    ]
    for text, c, w, exp, diff, irt in pos_data:
        add_q("Grammar", "Parts of Speech", diff, irt, text, c, w, exp)

    # 6. Active and Passive Voice
    voice_data = [
        ("Convert to Passive Voice: 'The site reliability team mitigated the denial-of-service attack within minutes.'",
         "The denial-of-service attack was mitigated by the site reliability team within minutes.",
         ["The denial-of-service attack has been mitigated by the site reliability team.",
          "The denial-of-service attack had been mitigated within minutes.",
          "The denial-of-service attack was mitigating by the site reliability team."],
         "Simple past active 'mitigated' transforms into 'was mitigated' in the passive voice.",
         "EASY", -0.6),
        ("Convert to Active Voice: 'All production deployments must be signed by the security officer.'",
         "The security officer must sign all production deployments.",
         ["The security officer had signed all production deployments.",
          "The security officer has to sign all production deployments.",
          "The security officer must be signing all production deployments."],
         "Modal passive 'must be signed' transforms to active modal 'must sign'.",
         "MEDIUM", 0.2),
        ("Convert to Passive Voice: 'Who designed this distributed message broker architecture?'",
         "By whom was this distributed message broker architecture designed?",
         ["By whom this distributed message broker architecture was designed?",
          "Who was this distributed message broker architecture designed by?",
          "By who was this distributed message broker architecture designed?"],
         "Interrogative 'Who' becomes 'By whom', followed by auxiliary inversion 'was [subject] designed'.",
         "HARD", 0.9),
        ("Convert to Passive Voice: 'They are refactoring the legacy authentication middleware.'",
         "The legacy authentication middleware is being refactored by them.",
         ["The legacy authentication middleware has been refactored by them.",
          "The legacy authentication middleware is refactored by them.",
          "The legacy authentication middleware was being refactored."],
         "Present continuous active 'are refactoring' becomes 'is being refactored'.",
         "EASY", -0.5),
        ("Convert to Passive Voice: 'Close the open SSH ports immediately.'",
         "Let the open SSH ports be closed immediately.",
         ["You should close the open SSH ports immediately.",
          "The open SSH ports are closed immediately.",
          "Let open SSH ports to be closed immediately."],
         "Imperative commands transform to passive using 'Let + subject + be + past participle'.",
         "MEDIUM", 0.4),
        ("Convert to Active Voice: 'A record number of pull requests had been reviewed by our mentors.'",
         "Our mentors had reviewed a record number of pull requests.",
         ["Our mentors reviewed a record number of pull requests.",
          "Our mentors have reviewed a record number of pull requests.",
          "Our mentors were reviewing a record number of pull requests."],
         "Past perfect passive 'had been reviewed' converts to past perfect active 'had reviewed'.",
         "EASY", -0.4),
        ("Convert to Passive Voice: 'Nobody has ever bypassed our hardware security module.'",
         "Our hardware security module has never been bypassed by anybody.",
         ["Our hardware security module had never been bypassed.",
          "Our hardware security module is never bypassed by anybody.",
          "Our hardware security module has been bypassed by nobody."],
         "Negative indefinite subject 'Nobody' with present perfect converts to 'has never been bypassed'.",
         "HARD", 0.8),
        ("Convert to Passive Voice: 'The director will announce the strategic reorganization tomorrow.'",
         "The strategic reorganization will be announced by the director tomorrow.",
         ["The strategic reorganization will announce by the director tomorrow.",
          "The strategic reorganization would be announced by the director tomorrow.",
          "The strategic reorganization is announced tomorrow."],
         "Simple future active 'will announce' becomes 'will be announced'.",
         "EASY", -0.7),
        ("Convert to Active Voice: 'It is believed that quantum computers will render RSA obsolete.'",
         "Experts believe that quantum computers will render RSA obsolete.",
         ["Experts are believing that quantum computers will render RSA obsolete.",
          "Experts believed that quantum computers would render RSA obsolete.",
          "Experts have believed that quantum computers render RSA obsolete."],
         "Impersonal passive 'It is believed that...' converts to active present 'Experts believe that...'.",
         "MEDIUM", 0.5),
        ("Convert to Passive Voice: 'One must keep one's commitments in professional engagements.'",
         "Commitments must be kept in professional engagements.",
         ["One's commitments must be kept by one in professional engagements.",
          "Commitments should be kept by anyone.",
          "One must be kept by commitments in professional engagements."],
         "General impersonal 'one' is omitted in concise passive construction: 'Commitments must be kept'.",
         "HARD", 1.0),
    ]
    for text, c, w, exp, diff, irt in voice_data:
        add_q("Grammar", "Active and Passive Voice", diff, irt, text, c, w, exp)

    # 7. Direct and Indirect Speech
    speech_data = [
        ("Change to Indirect Speech: The team lead said, 'We completed the zero-downtime migration yesterday.'",
         "The team lead said that they had completed the zero-downtime migration the previous day.",
         ["The team lead said that they completed the zero-downtime migration yesterday.",
          "The team lead said that they had completed the zero-downtime migration yesterday.",
          "The team lead said that they have completed the zero-downtime migration the day before."],
         "Direct past simple changes to past perfect ('had completed'), 'we' changes to 'they', and 'yesterday' becomes 'the previous day'.",
         "MEDIUM", 0.3),
        ("Change to Indirect Speech: The trainer said to the student, 'Why did you not submit the coding challenge on time?'",
         "The trainer asked the student why he had not submitted the coding challenge on time.",
         ["The trainer asked the student why did he not submit the coding challenge on time.",
          "The trainer asked the student that why he had not submitted the coding challenge on time.",
          "The trainer said to the student why he had not submitted the coding challenge on time."],
         "Wh-questions in indirect speech take affirmative word order (subject before verb) without 'that' or dummy auxiliary 'did'.",
         "HARD", 0.9),
        ("Change to Indirect Speech: She said, 'I am currently refactoring the sorting algorithm.'",
         "She said that she was currently refactoring the sorting algorithm.",
         ["She said that she is currently refactoring the sorting algorithm.",
          "She said that I was currently refactoring the sorting algorithm.",
          "She said that she had been currently refactoring the sorting algorithm."],
         "Present continuous 'am refactoring' shifts back to past continuous 'was refactoring'.",
         "EASY", -0.6),
        ("Change to Indirect Speech: The CTO said, 'The laws of computational complexity remain immutable.'",
         "The CTO said that the laws of computational complexity remain immutable.",
         ["The CTO said that the laws of computational complexity remained immutable.",
          "The CTO said that the laws of computational complexity had remained immutable.",
          "The CTO said that the laws of computational complexity would remain immutable."],
         "Universal truths, mathematical facts, and scientific principles do not backshift in reported speech.",
         "HARD", 1.1),
        ("Change to Indirect Speech: The interviewer said to me, 'Do you have experience with microfrontends?'",
         "The interviewer asked me if I had experience with microfrontends.",
         ["The interviewer asked me that if I had experience with microfrontends.",
          "The interviewer asked me did I have experience with microfrontends.",
          "The interviewer told me whether I have experience with microfrontends."],
         "Yes/No questions convert to indirect speech using 'if' or 'whether' with standard subject-verb order.",
         "MEDIUM", 0.2),
        ("Change to Indirect Speech: The mentor said, 'Work diligently and do not procrastinate.'",
         "The mentor advised them to work diligently and not to procrastinate.",
         ["The mentor advised them that they should work diligently and do not procrastinate.",
          "The mentor said them to work diligently and to not procrastinate.",
          "The mentor told to work diligently and avoid procrastination."],
         "Imperatives convert into infinitive structures ('to work diligently and not to procrastinate').",
         "EASY", -0.4),
        ("Change to Indirect Speech: 'Alas! We have lost the entire production database backup,' cried the sysadmin.",
         "The sysadmin exclaimed sorrowfully that they had lost the entire production database backup.",
         ["The sysadmin cried that they have lost the entire production database backup.",
          "The sysadmin exclaimed that alas they had lost the entire production database backup.",
          "The sysadmin told with grief that they lost the entire production database backup."],
         "Exclamations introduced by 'Alas!' are rendered with 'exclaimed sorrowfully/with sorrow that...'.",
         "HARD", 0.8),
        ("Change to Indirect Speech: The architect said, 'I will review your pull request tomorrow morning.'",
         "The architect said that he would review my pull request the next morning.",
         ["The architect said that he will review my pull request tomorrow morning.",
          "The architect told that he would review my pull request tomorrow morning.",
          "The architect said he will review my pull request the next morning."],
         "'Will' changes to 'would' and 'tomorrow morning' becomes 'the next morning'.",
         "EASY", -0.5),
        ("Change to Indirect Speech: The manager said to the team, 'Let us conduct a retrospection meeting.'",
         "The manager suggested to the team that they should conduct a retrospection meeting.",
         ["The manager ordered the team to let them conduct a retrospection meeting.",
          "The manager requested the team that let us conduct a retrospection meeting.",
          "The manager asked the team to conduct a retrospection meeting."],
         "'Let us' expressing a proposal or suggestion converts to 'suggested/proposed that they should...'.",
         "MEDIUM", 0.5),
        ("Change to Indirect Speech: The recruiter asked, 'How many years of Python experience do you possess?'",
         "The recruiter inquired how many years of Python experience I possessed.",
         ["The recruiter inquired that how many years of Python experience I possessed.",
          "The recruiter asked how many years of Python experience did I possess.",
          "The recruiter inquired how many years of Python experience had I possessed."],
         "Indirect question changes 'do you possess' into affirmative simple past 'I possessed'.",
         "MEDIUM", 0.4),
    ]
    for text, c, w, exp, diff, irt in speech_data:
        add_q("Grammar", "Direct and Indirect Speech", diff, irt, text, c, w, exp)

    # 8. Conjunctions
    conj_data = [
        ("The deployment was successful, _____ the telemetry metrics revealed elevated memory usage.",
         "yet", ["or", "so", "for"],
         "'Yet' functions as an adversative conjunction showing contrast between initial success and metric warnings.",
         "EASY", -0.6),
        ("Not only did the security team identify the vulnerability _____ they also patched it before disclosure.",
         "but", ["and", "or", "so"],
         "Correlative pair: 'Not only... but (also)'.",
         "EASY", -0.7),
        ("No sooner had the cluster restarted _____ the alert monitoring script triggered an automated diagnostic report.",
         "than", ["when", "then", "that"],
         "The correlative structure 'No sooner had... than' is standard for immediate temporal succession.",
         "HARD", 0.9),
        ("We must optimize our SQL queries, _____ the database server will experience severe lock contention.",
         "lest", ["otherwise", "unless", "except"],
         "In formal prose or when followed by 'should/bare subjunctive', 'lest' or here coordinate 'otherwise' works; with modal 'will', 'otherwise' denotes consequence.",
         "MEDIUM", 0.2),
        ("The engineer could not determine _____ the bug originated in the API gateway or the database driver.",
         "whether", ["if", "that", "weather"],
         "'Whether... or' is the standard correlative conjunction for presenting alternative choices or indirect questions.",
         "MEDIUM", 0.1),
        ("Scarcely had the keynote begun _____ the streaming platform suffered a worldwide broadcast interruption.",
         "when", ["than", "then", "before"],
         "'Scarcely had... when' is the correct correlative temporal pair.",
         "HARD", 0.8),
        ("The code is neither syntactically efficient _____ maintainable for junior engineers.",
         "nor", ["or", "neither", "also"],
         "Correlative pair: 'neither... nor'.",
         "EASY", -0.8),
        ("She decided to attend the hackathon _____ she was recovering from flu symptoms.",
         "although", ["despite", "because", "in spite"],
         "'Although' is a subordinating conjunction introducing a finite subordinate clause ('she was recovering').",
         "MEDIUM", 0.3),
        ("Take a backup of the production database _____ any table corruption occurs during migration.",
         "lest", ["in case", "unless", "until"],
         "'In case' introduces a contingency clause expressing precaution against a possible future event.",
         "EASY", -0.4),
        ("He is both a distinguished research scientist _____ an accomplished distributed systems architect.",
         "and", ["as well as", "along with", "also"],
         "Correlative pair: 'both... and'.",
         "MEDIUM", 0.4),
    ]
    for text, c, w, exp, diff, irt in conj_data:
        add_q("Grammar", "Conjunctions", diff, irt, text, c, w, exp)

    # 9. Modals
    modals_data = [
        ("Engineers _____ strictly comply with ISO 27001 data protection protocols during cloud operations.",
         "must", ["might", "may", "could"],
         "'Must' communicates non-negotiable obligation and mandatory compliance.",
         "EASY", -0.7),
        ("Given the sudden increase in system latency, there _____ be a bottleneck in the upstream message broker.",
         "might", ["shall", "would", "must have"],
         "'Might' expresses tentative possibility or deduction based on indirect symptoms.",
         "MEDIUM", 0.2),
        ("You _____ not have pushed untracked secrets to the public repository; it violated our security policy.",
         "should", ["would", "must", "could"],
         "'Should not have + past participle' expresses criticism or regret regarding a past inappropriate action.",
         "MEDIUM", 0.3),
        ("In automated build pipelines, any unit test failure _____ immediately halt subsequent artifact packaging.",
         "shall", ["might", "could", "may"],
         "In formal technical specifications and standards, 'shall' denotes an absolute mandatory requirement.",
         "HARD", 0.8),
        ("When we were deploying on bare-metal servers, we _____ frequently compile kernels from scratch.",
         "would", ["will", "can", "may"],
         "'Would' expresses habitual or repeated past actions.",
         "MEDIUM", 0.4),
        ("The junior developer _____ have resolved the race condition on his own; an experienced architect guided him.",
         "cannot", ["must not", "might not", "should not"],
         "'Cannot have + past participle' expresses high logical impossibility regarding a past event.",
         "HARD", 1.0),
        ("Candidates _____ bring a valid government photo identity card to enter the assessment hall.",
         "ought to", ["must", "can", "might"],
         "'Must' is mandatory requirement, but here 'must' is absent or 'ought to' expresses strong moral/formal duty.",
         "EASY", -0.5),
        ("If you require an extension on the coding assessment, you _____ request formal approval from the proctor.",
         "may", ["shall", "will", "would"],
         "'May' expresses formal permission in administrative contexts.",
         "EASY", -0.6),
        ("The server rack _____ hold up to forty-two standard rack units without overheating.",
         "can", ["may", "must", "shall"],
         "'Can' denotes technical capacity or capability.",
         "EASY", -0.8),
        ("He _____ rather refactor the authentication engine than patch the legacy monolith.",
         "would", ["should", "could", "must"],
         "'Would rather' is the standard modal idiom expressing preference.",
         "MEDIUM", 0.1),
    ]
    for text, c, w, exp, diff, irt in modals_data:
        add_q("Grammar", "Modals", diff, irt, text, c, w, exp)

    # 10. Conditional Sentences
    cond_data = [
        ("If the container engine crashes, the orchestrator _____ a replacement pod automatically.",
         "spawns", ["will spawn", "would spawn", "spawned"],
         "Zero conditional expresses technical general truths and automated cause-effect: simple present in both clauses.",
         "EASY", -0.6),
        ("If the client approves the revised statement of work by Friday, we _____ the sprint next Monday.",
         "will commence", ["commenced", "would commence", "had commenced"],
         "First conditional (real future possibility): if + present simple, main clause + will + base verb.",
         "EASY", -0.7),
        ("If our startup _____ access to dedicated GPU clusters, we could train our foundational models in half the time.",
         "had", ["has", "have", "would have"],
         "Second conditional (hypothetical present): if + past subjunctive ('had'), main clause + would/could + verb.",
         "MEDIUM", 0.3),
        ("If the cloud provider had notified us of the scheduled maintenance, we _____ our failover clusters in advance.",
         "would have reconfigured", ["will reconfigure", "reconfigured", "would reconfigure"],
         "Third conditional (hypothetical past): if + past perfect, main clause + would have + past participle.",
         "MEDIUM", 0.4),
        ("Had the security team _____ the compromised API credentials, the exfiltration could have been prevented.",
         "revoked", ["revoke", "revoking", "been revoked"],
         "Inverted third conditional ('Had + subject + past participle') omits 'if'.",
         "HARD", 0.9),
        ("If he were more disciplined with code reviews, our codebase _____ far fewer regression bugs.",
         "would contain", ["will contain", "contained", "has contained"],
         "Second conditional with subjunctive 'were': main clause takes 'would + base verb'.",
         "MEDIUM", 0.2),
        ("Were the company _____ to acquire the distributed database vendor, it would consolidate its market lead.",
         "to decide", ["decided", "decides", "deciding"],
         "Inverted formal conditional with 'Were + subject + to-infinitive'.",
         "HARD", 1.1),
        ("If you heat water to 100 degrees Celsius at standard atmospheric pressure, it _____.",
         "boils", ["will boil", "would boil", "boiled"],
         "Zero conditional for physical and scientific laws uses simple present in both clauses.",
         "EASY", -0.8),
        ("If I _____ in your position, I would negotiate the equity compensation package before signing.",
         "were", ["was", "am", "would be"],
         "Subjunctive mood uses 'were' for all persons in hypothetical conditionals.",
         "MEDIUM", 0.1),
        ("Had I known the complexity of the graph traversal problem, I _____ more time to algorithmic dynamic programming.",
         "would have devoted", ["devoted", "will devote", "would devote"],
         "Inverted third conditional requires 'would have + past participle' in the independent clause.",
         "HARD", 0.8),
    ]
    for text, c, w, exp, diff, irt in cond_data:
        add_q("Grammar", "Conditional Sentences", diff, irt, text, c, w, exp)

    print("Section 1 (Grammar) compiled: 100 questions.")

    # =========================================================================
    # SECTION 2: VOCABULARY (8 Topics)
    # =========================================================================

    # 1. Synonyms
    syn_data = [
        ("Choose the word most nearly EQUIVALENT in meaning to: 'EPHEMERAL'",
         "Transient", ["Permanent", "Ponderous", "Resilient"],
         "'Ephemeral' means lasting for a very short time; 'transient' is its exact synonym.",
         "MEDIUM", 0.3),
        ("Choose the word most nearly EQUIVALENT in meaning to: 'UBIQUITOUS'",
         "Omnipresent", ["Scarce", "Occasional", "Localized"],
         "'Ubiquitous' means present, appearing, or found everywhere; 'omnipresent' is an exact synonym.",
         "EASY", -0.5),
        ("Choose the word most nearly EQUIVALENT in meaning to: 'METICULOUS'",
         "Fastidious", ["Careless", "Cursory", "Reckless"],
         "'Meticulous' means showing great attention to detail; 'fastidious' signifies meticulous care.",
         "MEDIUM", 0.4),
        ("Choose the word most nearly EQUIVALENT in meaning to: 'PRAGMATIC'",
         "Utilitarian", ["Idealistic", "Dogmatic", "Speculative"],
         "'Pragmatic' means dealing with matters sensibly and realistically based on practical considerations.",
         "EASY", -0.4),
        ("Choose the word most nearly EQUIVALENT in meaning to: 'ESOTERIC'",
         "Arcane", ["Exoteric", "Commonplace", "Transparent"],
         "'Esoteric' describes knowledge intended for or likely to be understood by only a small number of people; 'arcane' is synonymous.",
         "HARD", 0.9),
        ("Choose the word most nearly EQUIVALENT in meaning to: 'TACITURN'",
         "Reticent", ["Loquacious", "Garrulous", "Effusive"],
         "'Taciturn' denotes a person reserved or uncommunicative in speech; 'reticent' is an exact match.",
         "HARD", 1.0),
        ("Choose the word most nearly EQUIVALENT in meaning to: 'AMELIORATE'",
         "Improve", ["Worsen", "Exacerbate", "Stagnate"],
         "'Ameliorate' means to make something bad or unsatisfactory better.",
         "MEDIUM", 0.2),
        ("Choose the word most nearly EQUIVALENT in meaning to: 'COGNIZANT'",
         "Aware", ["Oblivious", "Indifferent", "Confused"],
         "'Cognizant' means having knowledge or being aware of something.",
         "EASY", -0.6),
        ("Choose the word most nearly EQUIVALENT in meaning to: 'TENACIOUS'",
         "Persistent", ["Yielding", "Fragile", "Irresolute"],
         "'Tenacious' means tending to keep a firm hold of something; clinging or adhering closely; persistent.",
         "EASY", -0.5),
        ("Choose the word most nearly EQUIVALENT in meaning to: 'EQUANIMITY'",
         "Composure", ["Agitation", "Trepidation", "Euphoria"],
         "'Equanimity' denotes mental calmness, composure, and evenness of temper, especially in difficult situations.",
         "HARD", 1.1),
    ]
    for text, c, w, exp, diff, irt in syn_data:
        add_q("Vocabulary", "Synonyms", diff, irt, text, c, w, exp)

    # 2. Antonyms
    ant_data = [
        ("Choose the word most OPPOSITE in meaning to: 'EXACERBATE'",
         "Alleviate", ["Aggravate", "Intensify", "Worsen"],
         "'Exacerbate' means to make a problem worse; its direct antonym is 'alleviate' (to make less severe).",
         "MEDIUM", 0.3),
        ("Choose the word most OPPOSITE in meaning to: 'CANDID'",
         "Evasive", ["Frank", "Blunt", "Open"],
         "'Candid' means truthful and straightforward; its opposite is 'evasive' (tending to avoid or conceal).",
         "EASY", -0.6),
        ("Choose the word most OPPOSITE in meaning to: 'SPARSE'",
         "Dense", ["Scant", "Meager", "Sporadic"],
         "'Sparse' means thinly dispersed or scattered; its antonym is 'dense'.",
         "EASY", -0.8),
        ("Choose the word most OPPOSITE in meaning to: 'DILATORY'",
         "Expeditious", ["Sluggish", "Tardy", "Procrastinating"],
         "'Dilatory' means slow to act or intended to cause delay; 'expeditious' means done with speed and efficiency.",
         "HARD", 1.0),
        ("Choose the word most OPPOSITE in meaning to: 'LACONIC'",
         "Verbose", ["Terse", "Pithy", "Succinct"],
         "'Laconic' means using very few words; 'verbose' means using or expressed in more words than are needed.",
         "MEDIUM", 0.5),
        ("Choose the word most OPPOSITE in meaning to: 'BELLIGERENT'",
         "Pacifistic", ["Antagonistic", "Pugnacious", "Hostile"],
         "'Belligerent' means hostile and aggressive; its direct antonym is 'pacifistic' or peaceful.",
         "MEDIUM", 0.2),
        ("Choose the word most OPPOSITE in meaning to: 'GREGARIOUS'",
         "Reclusive", ["Sociable", "Convivial", "Outgoing"],
         "'Gregarious' means fond of company and sociable; its opposite is 'reclusive' or solitary.",
         "MEDIUM", 0.4),
        ("Choose the word most OPPOSITE in meaning to: 'SUPERFLUOUS'",
         "Indispensable", ["Redundant", "Excessive", "Nonessential"],
         "'Superfluous' means unnecessary or more than enough; its antonym is 'indispensable' (vital, essential).",
         "EASY", -0.5),
        ("Choose the word most OPPOSITE in meaning to: 'PRODIGAL'",
         "Frugal", ["Extravagant", "Wasteful", "Profligate"],
         "'Prodigal' means spending money or resources freely and recklessly; its opposite is 'frugal' (economical).",
         "HARD", 0.8),
        ("Choose the word most OPPOSITE in meaning to: 'VENERATION'",
         "Contempt", ["Reverence", "Admiration", "Homage"],
         "'Veneration' means great respect or reverence; its direct antonym is 'contempt' (disdain, lack of respect).",
         "HARD", 0.9),
    ]
    for text, c, w, exp, diff, irt in ant_data:
        add_q("Vocabulary", "Antonyms", diff, irt, text, c, w, exp)

    # 3. One-Word Substitution
    ows_data = [
        ("Select the single word that best defines: 'One who donates time and resources to promote the welfare of humanity'",
         "Philanthropist", ["Misanthrope", "Altruist", "Hedonist"],
         "A 'philanthropist' donates money and resources to humanitarian causes.",
         "EASY", -0.7),
        ("Select the single word that best defines: 'A remedy or solution that purports to cure all diseases or difficulties'",
         "Panacea", ["Nostrum", "Placebo", "Elixir"],
         "'Panacea' is a universal remedy or cure-all.",
         "EASY", -0.6),
        ("Select the single word that best defines: 'One who possesses total, boundless, and infinite knowledge'",
         "Omniscient", ["Omnipotent", "Omnipresent", "Polymath"],
         "'Omniscient' means all-knowing; 'omnipotent' means all-powerful; 'omnipresent' means present everywhere.",
         "MEDIUM", 0.2),
        ("Select the single word that best defines: 'A person incapable of making errors or being wrong'",
         "Infallible", ["Impeccable", "Incorrigible", "Invulnerable"],
         "'Infallible' means incapable of making mistakes or failing.",
         "EASY", -0.5),
        ("Select the single word that best defines: 'A post or office for which high compensation is received but no real work is performed'",
         "Sinecure", ["Honorarium", "Perquisite", "Sabbatical"],
         "A 'sinecure' is a salaried position requiring little or no actual responsibility.",
         "HARD", 1.0),
        ("Select the single word that best defines: 'The state or quality of being lasting or existing forever'",
         "Perpetuity", ["Longevity", "Proximity", "Tenacity"],
         "'Perpetuity' denotes endless duration or timeless existence.",
         "MEDIUM", 0.4),
        ("Select the single word that best defines: 'A person who renounces a religious, political, or philosophical belief or cause'",
         "Apostate", ["Zealot", "Iconoclast", "Ascetic"],
         "An 'apostate' abandons or renounces their former beliefs or allegiance.",
         "HARD", 1.2),
        ("Select the single word that best defines: 'Government or administration conducted by civil officials and administrative bureaus'",
         "Bureaucracy", ["Autocracy", "Plutocracy", "Oligarchy"],
         "'Bureaucracy' is administration characterized by official procedures and hierarchical bureaus.",
         "EASY", -0.8),
        ("Select the single word that best defines: 'An excessive, irrational preoccupation or enthusiasm for one specific idea or hobby'",
         "Monomania", ["Megalomania", "Kleptomania", "Dipsomania"],
         "'Monomania' is an exaggerated obsession with a single topic or pursuit.",
         "HARD", 0.9),
        ("Select the single word that best defines: 'Something that is so delicate, light, or airy as to seem not of this world'",
         "Ethereal", ["Corporeal", "Substantial", "Terrestrial"],
         "'Ethereal' describes something extremely delicate and light in a way that seems otherworldly.",
         "MEDIUM", 0.5),
    ]
    for text, c, w, exp, diff, irt in ows_data:
        add_q("Vocabulary", "One-Word Substitution", diff, irt, text, c, w, exp)

    # 4. Idioms and Phrases
    idioms_data = [
        ("What is the meaning of the idiom: 'To bite the bullet'?",
         "To endure a painful situation with fortitude",
         ["To discharge a firearm recklessly",
          "To act hastily without preparation",
          "To surrender unconditionally to an adversary"],
         "'To bite the bullet' means to face a grim or difficult situation with courage and stoicism.",
         "EASY", -0.8),
        ("What is the meaning of the idiom: 'To burn the candle at both ends'?",
         "To exhaust one's energy by working excessively early and late",
         ["To conserve electrical power during night shifts",
          "To invest capital in two competing ventures",
          "To double the velocity of an agile engineering sprint"],
         "'Burning the candle at both ends' signifies overworking oneself without adequate rest.",
         "EASY", -0.6),
        ("What does the phrase 'A blessing in disguise' denote?",
         "An apparent misfortune that eventually yields positive outcomes",
         ["A deliberate deception perpetrated by a trusted colleague",
          "A financial dividend distributed unexpectedly",
          "An auspicious omen celebrated across the enterprise"],
         "'A blessing in disguise' denotes an apparent adversity whose ultimate consequences prove beneficial.",
         "EASY", -0.7),
        ("In a boardroom dispute, if an executive 'throws in the towel', what has he done?",
         "Admitted defeat and ceased contending",
         ["Issued a formal ultimatum to the committee",
          "Presented clean and audited financial ledgers",
          "Demanded an immediate vote of confidence"],
         "'Throw in the towel' originated in boxing and metaphorically signifies admitting defeat or surrendering.",
         "EASY", -0.5),
        ("What is the meaning of: 'To take someone's words with a grain of salt'?",
         "To view assertions with healthy skepticism and reservation",
         ["To season a meal before communal dining",
          "To accept statements as unquestionable dogma",
          "To record minutes verbatim during an arbitration"],
         "Taking assertions 'with a grain of salt' implies not accepting them uncritically at face value.",
         "MEDIUM", 0.2),
        ("What does the expression 'To steer clear of' signify?",
         "To carefully avoid something hazardous or undesirable",
         ["To navigate through turbulent maritime waters",
          "To clarify misunderstandings between conflicting parties",
          "To assume direct leadership of an engineering division"],
         "'To steer clear of' means to deliberately keep away from or avoid.",
         "EASY", -0.4),
        ("If an initiative is 'back to the drawing board', what does this indicate?",
         "The initial plan failed and must be reimagined from the beginning",
         ["The technical schematics have been submitted to patent attorneys",
          "Architects have been hired to expand office premises",
          "The proposal has received unanimous board approval"],
         "'Back to the drawing board' signifies that an attempt failed and a completely fresh plan is necessary.",
         "MEDIUM", 0.1),
        ("What is the significance of: 'The elephant in the room'?",
         "An obvious, major problem that everyone avoids discussing",
         ["An enormous financial investment by institutional backers",
          "A massive mainframe computer dominating server rooms",
          "A clumsy mistake committed by executive management"],
         "'The elephant in the room' refers to a glaring truth or dilemma that people consciously ignore because it is uncomfortable.",
         "MEDIUM", 0.3),
        ("What does the idiom 'To play devil's advocate' mean?",
         "To argue an opposing viewpoint purely to test the strength of an argument",
         ["To collaborate with malevolent adversaries",
          "To deliberately sabotage an ongoing software release",
          "To provide fraudulent legal defense in arbitration"],
         "'To play devil's advocate' means adopting an alternative stance to test assumptions and provoke rigorous critical thinking.",
         "HARD", 0.8),
        ("If an engineer is 'at her wit's end', what does this imply?",
         "She is utterly overwhelmed and completely unsure of what to do next",
         ["She has reached the pinnacle of intellectual mastery",
          "She has authored an exceptionally clever algorithm",
          "She has concluded her employment contract with distinction"],
         "Being 'at one's wit's end' implies being so worried, confused, or exhausted that one does not know how to proceed.",
         "HARD", 0.7),
    ]
    for text, c, w, exp, diff, irt in idioms_data:
        add_q("Vocabulary", "Idioms and Phrases", diff, irt, text, c, w, exp)

    # 5. Homonyms and Homophones
    homo_data = [
        ("The university appointed a new _____ who pledged to uphold academic integrity.",
         "principal", ["principle", "principality", "prince"],
         "'Principal' is the head of a school or institution; 'principle' refers to a fundamental rule or truth.",
         "EASY", -0.6),
        ("The engineering team ordered high-grade letterheads from the local _____ store.",
         "stationery", ["stationary", "stationarity", "stationer's"],
         "'Stationery' (with an 'e') refers to writing paper and envelopes; 'stationary' (with an 'a') means unmoving.",
         "EASY", -0.7),
        ("The new microservice architecture perfectly _____ our existing cloud infrastructure.",
         "complements", ["compliments", "compliances", "complicate"],
         "'Complement' means to add to in a way that enhances or completes; 'compliment' means an expression of praise.",
         "MEDIUM", 0.2),
        ("The algorithm evaluates _____ values across isolated time steps.",
         "discrete", ["discreet", "discretional", "discretionary"],
         "'Discrete' means individually separate and distinct; 'discreet' means careful, tactful, and circumspect.",
         "MEDIUM", 0.4),
        ("The investor was asked to _____ the company's financial forecast for any potential anomalies.",
         "pore over", ["pour over", "poor over", "pure over"],
         "'Pore over' means to examine or read something with great attentiveness.",
         "HARD", 0.9),
        ("The defendant stood before the _____ to hear the jury's verdict.",
         "altar", ["alter", "alert", "altor"],
         "Wait, 'altar' is religious; in legal context 'bar' or 'alter' means change. Here, 'alter' means change, 'altar' is a table in a church.",
         "HARD", 0.8),
        ("The software startup had to _____ its deployment schedule due to unexpected hardware delays.",
         "alter", ["altar", "alterer", "alert"],
         "'Alter' means to change or adjust; 'altar' is an elevated sacred platform.",
         "EASY", -0.5),
        ("She held the _____ of leadership firmly throughout the company's restructuring.",
         "reins", ["rains", "reigns", "reining"],
         "'Reins' refers to straps used to control a horse, metaphorically meaning direction/control; 'reign' is the period of a monarch's rule.",
         "MEDIUM", 0.3),
        ("The solar flare will certainly _____ long-distance satellite communications.",
         "affect", ["effect", "affects", "effecting"],
         "'Affect' is predominantly a verb meaning to influence; 'effect' is predominantly a noun meaning the result.",
         "EASY", -0.6),
        ("The security council had to _____ the unruly crowd outside the assembly hall.",
         "disperse", ["disburse", "dispense", "disposal"],
         "'Disperse' means to scatter or break up; 'disburse' means to pay out funds from an account.",
         "HARD", 1.0),
    ]
    for text, c, w, exp, diff, irt in homo_data:
        add_q("Vocabulary", "Homonyms and Homophones", diff, irt, text, c, w, exp)

    # 6. Commonly Confused Words
    ccw_data = [
        ("The speaker's remarks seemed to _____ that the current leadership team was negligent.",
         "imply", ["infer", "refer", "defer"],
         "The speaker 'implies' (hints at, suggests indirectly), while the listener 'infers' (deduces from evidence).",
         "MEDIUM", 0.3),
        ("We must _____ that all database connections are safely terminated before taking down the host.",
         "ensure", ["insure", "assure", "reassure"],
         "'Ensure' means to make certain that something happens; 'insure' refers to financial insurance protection.",
         "EASY", -0.5),
        ("The lead investigator attempted to _____ an honest confession from the suspect.",
         "elicit", ["illicit", "elide", "elute"],
         "'Elicit' is a verb meaning to draw out or evoke a response; 'illicit' is an adjective meaning illegal.",
         "HARD", 0.8),
        ("The screws holding the cooling heatsink had become _____, causing thermal throttling.",
         "loose", ["lose", "loss", "looseness"],
         "'Loose' is an adjective meaning not tight or firmly fixed; 'lose' is a verb meaning to misplace or suffer defeat.",
         "EASY", -0.8),
        ("The historical monument will remain standing for _____ generations to appreciate.",
         "future", ["further", "farther", "futuristic"],
         "'Future' denotes upcoming time; 'further' denotes degree; 'farther' denotes physical distance.",
         "EASY", -0.7),
        ("The board was unwilling to accept any amendments that might compromise the company's core _____.",
         "principles", ["principals", "principalities", "prince"],
         "'Principles' refers to fundamental truths, moral values, or foundational rules.",
         "EASY", -0.6),
        ("The company's rapid expansion was _____ to its relentless investment in developer education.",
         "due", ["do", "dew", "duo"],
         "'Due to' is an adjectival phrase meaning attributable to or caused by.",
         "EASY", -0.9),
        ("His analytical arguments were far more cogent and sound _____ those presented by the opposing counsel.",
         "than", ["then", "that", "thus"],
         "'Than' is used for comparisons; 'then' designates time or sequence.",
         "EASY", -0.8),
        ("The newly appointed director of cybersecurity is remarkably _____ at vulnerability triage.",
         "adept", ["adapt", "adopt", "advent"],
         "'Adept' means highly skilled or proficient; 'adapt' means to adjust; 'adopt' means to take up or choose.",
         "MEDIUM", 0.4),
        ("The legal team scrutinized every clause in the contract to avoid inadvertent _____ of confidentiality.",
         "breaches", ["breeches", "bleaches", "broaches"],
         "'Breach' refers to an infraction or violation of a law/contract; 'breeches' refers to trousers.",
         "MEDIUM", 0.2),
    ]
    for text, c, w, exp, diff, irt in ccw_data:
        add_q("Vocabulary", "Commonly Confused Words", diff, irt, text, c, w, exp)

    # 7. Word Usage
    wu_data = [
        ("Identify the sentence where the word 'SANCTION' is used in the sense of 'OFFICIAL APPROVAL':",
         "The architectural committee gave its official sanction to the cloud migration blueprint.",
         ["International bodies imposed severe economic sanctions on the rogue nation.",
          "Violating safety protocols will lead to punitive sanctions by HR.",
          "The rogue trader operated under threat of immediate disciplinary sanctions."],
         "'Sanction' is a contronym: it can mean official authorization/approval or a punitive penalty depending on context.",
         "HARD", 0.9),
        ("Choose the most contextually fitting word: 'The CEO's speech was so _____ that no employee left with clarity regarding the future roadmap.'",
         "nebulous", ["lucid", "incisive", "pellucid"],
         "'Nebulous' means vague, indistinct, or cloudy, making it the antonym of clarity.",
         "MEDIUM", 0.4),
        ("Choose the most contextually fitting word: 'The company's profits soared due to its _____ allocation of capital across high-margin cloud services.'",
         "judicious", ["capricious", "prodigal", "precipitous"],
         "'Judicious' means having, showing, or done with good sense or judgment.",
         "MEDIUM", 0.3),
        ("Choose the most contextually fitting word: 'The research scientist provided _____ documentation, accounting for every edge case in the cryptographic protocol.'",
         "exhaustive", ["exhausted", "evanescent", "cursory"],
         "'Exhaustive' means fully comprehensive, thorough, and leaving nothing omitted.",
         "EASY", -0.5),
        ("Identify the sentence where 'FAST' is used as an ADVERB:",
         "The telemetry daemon was designed to synchronize fast under peak network strain.",
         ["She engaged in a 24-hour fast for medical screening.",
          "The engineers maintained a fast pace throughout the sprint.",
          "The fastener secured the rack mount firmly in place."],
         "In this sentence, 'fast' modifies the verb 'synchronize', answering how it operates, hence functioning as an adverb.",
         "MEDIUM", 0.5),
        ("Choose the most contextually fitting word: 'The candidate's resume was filled with _____ claims that quickly crumbled under rigorous technical questioning.'",
         "spurious", ["verifiable", "substantiated", "authentic"],
         "'Spurious' means not being what it purports to be; false or fake.",
         "MEDIUM", 0.4),
        ("Choose the most contextually fitting word: 'Her presentation was noted for its _____; she conveyed in ten minutes what others took an hour to articulate.'",
         "brevity", ["verbosity", "prolixity", "redundancy"],
         "'Brevity' means concise and exact use of words in writing or speech.",
         "EASY", -0.6),
        ("Choose the most contextually fitting word: 'The sudden hardware failure placed the enterprise in a highly _____ financial and operational position.'",
         "precarious", ["invulnerable", "tenable", "lucrative"],
         "'Precarious' means not securely held or in position; dangerously likely to fall or collapse; uncertain.",
         "EASY", -0.4),
        ("Choose the word that accurately completes the professional sentence: 'The committee was impressed by the candidate's _____ composure under hostile cross-examination.'",
         "unflappable", ["flustered", "petulant", "erratic"],
         "'Unflappable' describes someone who remains calm and unruffled under severe pressure.",
         "HARD", 0.8),
        ("Choose the most contextually fitting word: 'The engineer's argument was completely _____, relying entirely on debunked assumptions.'",
         "specious", ["cogent", "valid", "persuasive"],
         "'Specious' describes an argument that appears superficially plausible or attractive but is actually wrong or fallacious.",
         "HARD", 1.1),
    ]
    for text, c, w, exp, diff, irt in wu_data:
        add_q("Vocabulary", "Word Usage", diff, irt, text, c, w, exp)

    # 8. Phrasal Verbs
    pv_data = [
        ("The executive committee decided to _____ the merger discussions after financial irregularities were discovered.",
         "call off", ["call out", "call on", "call for"],
         "'Call off' means to cancel an event or formal arrangement.",
         "EASY", -0.7),
        ("Our site reliability engineers were instructed to _____ the underlying cause of the latency spikes.",
         "look into", ["look up", "look after", "look down on"],
         "'Look into' means to investigate or examine thoroughly.",
         "EASY", -0.8),
        ("The junior developer was reluctant to _____ the controversial bug during the executive all-hands meeting.",
         "bring up", ["bring down", "bring about", "bring off"],
         "'Bring up' means to mention or introduce a topic for discussion.",
         "MEDIUM", 0.2),
        ("When supply chain deliveries stalled, the manufacturing line quickly _____ critical microcontroller chips.",
         "ran out of", ["ran into", "ran through", "ran away with"],
         "'Run out of' means to completely exhaust one's supply of something.",
         "EASY", -0.6),
        ("The lead architect was asked to _____ the technical roadmap for the board of directors.",
         "lay out", ["lay off", "lay into", "lay down"],
         "'Lay out' means to explain, detail, or arrange a plan or set of ideas clearly.",
         "MEDIUM", 0.3),
        ("The contractor threatened to _____ of the partnership if contractual milestones were repeatedly delayed.",
         "back out", ["back up", "back off", "back down"],
         "'Back out' means to withdraw from an agreement, contract, or undertaking.",
         "MEDIUM", 0.1),
        ("The team worked through the night to _____ the zero-downtime data migration successfully.",
         "carry out", ["carry on", "carry away", "carry through"],
         "'Carry out' means to perform, conduct, or complete an operation or task.",
         "EASY", -0.5),
        ("The project manager had to _____ the release candidate until security audits could be certified.",
         "put off", ["put up", "put out", "put in"],
         "'Put off' means to postpone or delay an event until a later time.",
         "EASY", -0.7),
        ("Despite vigorous public opposition, the management decided to _____ with the company reorganization.",
         "press ahead", ["press down", "press off", "press up"],
         "'Press ahead' means to continue doing something with determination despite difficulties or resistance.",
         "HARD", 0.8),
        ("He managed to _____ the challenging negotiation and secured venture financing on favorable terms.",
         "pull off", ["pull through", "pull down", "pull in"],
         "'Pull off' is an informal phrasal verb meaning to achieve or accomplish something difficult successfully.",
         "HARD", 0.9),
    ]
    for text, c, w, exp, diff, irt in pv_data:
        add_q("Vocabulary", "Phrasal Verbs", diff, irt, text, c, w, exp)

    print("Section 2 (Vocabulary) compiled: 80 questions.")

    # =========================================================================
    # SECTION 3: READING COMPREHENSION (6 Topics & Real Passages)
    # =========================================================================

    rc_p1_title = "AI in Clinical Diagnostics: Precision versus Oversight"
    rc_p1_text = (
        "The integration of deep learning algorithms into clinical diagnostics represents one of the most promising "
        "frontiers in modern medicine. Neural networks trained on millions of radiologic scans and histopathological "
        "slides routinely achieve diagnostic accuracy rates that rival or surpass board-certified physicians in identifying "
        "early-stage neoplasms, diabetic retinopathy, and subtle pulmonary micro-embolisms. Proponents assert that "
        "algorithmic triage can alleviate severe workforce shortages, reduce diagnostic latency, and democratize specialized "
        "diagnostic capability in historically underserved rural clinics.\n\n"
        "Yet, this technological leap introduces profound epistemic and operational challenges. Modern deep architectures "
        "function largely as inscrutable 'black boxes', lacking interpretable decision boundaries. When an algorithm flags "
        "a lesion, it rarely provides a transparent pathophysiological rationale, forcing practitioners into an uncomfortable "
        "dilemma: blindly defer to the model's statistical probability or expend valuable clinical hours attempting to "
        "reconcile opaque outputs with holistic patient history. Furthermore, recent empirical studies reveal that machine "
        "learning models exhibit acute sensitivity to domain shifts. Algorithms calibrated on images acquired using specific "
        "high-end hospital scanners frequently suffer severe performance degradation when exposed to lower-resolution data "
        "from peripheral clinics.\n\n"
        "Consequently, leading bioethicists and health informatics specialists advocate an augmentative paradigm rather "
        "than total automation. Clinicians must remain strictly 'in the loop', exercising final diagnostic authority and "
        "adjudicating model suggestions within the broader biographical and physiological context of the individual patient. "
        "Without rigorous external validation, ongoing drift monitoring, and transparent algorithmic provenance, the premature "
        "deployment of AI risks institutionalizing systemic diagnostic inequities under the guise of objective computation."
    )
    passages.append({
        "title": rc_p1_title,
        "content": rc_p1_text,
        "topic": "Passage-Based Questions"
    })

    # P1 Questions
    add_q("Reading Comprehension", "Main Idea Identification", "MEDIUM", 0.3,
          "What is the central thesis of the passage regarding AI in healthcare?",
          "While AI offers unprecedented diagnostic precision, clinical oversight and algorithmic safeguards are essential to prevent opaque and inequitable outcomes.",
          ["AI models have proven too unreliable to warrant any practical deployment in clinical environments.",
           "Medical practitioners should completely automate diagnostic radiology to resolve workforce shortages.",
           "Domain shift between hospital scanners is an insurmountable barrier to computer vision technology."],
          "The passage presents both the profound capabilities and the severe epistemic risks of clinical AI, concluding that augmentative human-in-the-loop oversight is necessary.",
          passage_title=rc_p1_title)

    add_q("Reading Comprehension", "Finding Specific Information", "EASY", -0.5,
          "According to the second paragraph, what causes deep learning models to experience performance degradation in peripheral clinics?",
          "Sensitivity to domain shifts caused by variations in image resolution and hardware specifications.",
          ["A severe shortage of certified board radiologists in rural communities.",
           "Intentional adversarial data manipulation by malicious external actors.",
           "Excessive computational latency in modern cloud-based diagnostic networks."],
          "The passage explicitly notes that models calibrated on specific high-end scanners suffer severe degradation when exposed to lower-resolution data from peripheral clinics.",
          passage_title=rc_p1_title)

    add_q("Reading Comprehension", "Inference-Based Questions", "HARD", 0.9,
          "What can be logically inferred regarding the 'black box' nature of deep learning diagnostic algorithms?",
          "The lack of mechanistic pathophysiological rationale impedes clinicians' ability to verify whether a diagnosis stems from genuine pathology or spurious correlation.",
          ["Deep learning networks are deliberately programmed by vendors to conceal proprietary clinical algorithms.",
           "Clinicians universally reject algorithmic recommendations that cannot be mathematically proven on paper.",
           "Medical malpractice insurance automatically invalidates any diagnostic outcome derived from neural computation."],
          "Because the black-box nature yields outputs without transparent pathophysiological rationales, clinicians cannot easily distinguish genuine diagnostic insight from dataset artifacts.",
          passage_title=rc_p1_title)

    add_q("Reading Comprehension", "Author's Tone and Purpose", "MEDIUM", 0.4,
          "The author's rhetorical tone toward the deployment of artificial intelligence in healthcare is best characterized as:",
          "Cautiously optimistic yet analytical and cautionary",
          ["Dismissive and overtly hostile",
           "Unreservedly enthusiastic and utopian",
           "Indifferent and purely anecdotal"],
          "The author acknowledges the genuine diagnostic benefits while rigorously examining operational and ethical risks, adopting a balanced, cautionary tone.",
          passage_title=rc_p1_title)

    add_q("Reading Comprehension", "Contextual Vocabulary", "MEDIUM", 0.5,
          "As used in the second paragraph, the word 'inscrutable' most nearly denotes:",
          "Impenetrable and impossible to comprehend or interpret",
          ["Unreliable and prone to hardware failure",
           "Remarkably swift in numerical processing",
           "Universally certified by regulatory bodies"],
          "'Inscrutable' means impossible to understand or interpret, referring to the opaque 'black-box' nature of neural networks.",
          passage_title=rc_p1_title)

    add_q("Reading Comprehension", "Passage-Based Questions", "HARD", 0.8,
          "Which of the following actions would the author most likely support to mitigate the risks discussed in the passage?",
          "Mandating continuous post-market drift monitoring and requiring that human clinicians retain ultimate diagnostic sign-off.",
          ["Banning deep learning architectures until fully transparent linear models achieve equivalent diagnostic accuracy.",
           "Allowing hospital administrators to deploy unvalidated commercial models to reduce clinical staffing expenditure.",
           "Restricting automated diagnostic assistance exclusively to metropolitan tertiary care centers."],
          "The author explicitly advocates an augmentative paradigm where clinicians remain in the loop alongside ongoing drift monitoring and rigorous external validation.",
          passage_title=rc_p1_title)

    # Passage 2: Microservices and Distributed Systems
    rc_p2_title = "The Microservices Architecture: Decentralization and Operational Realities"
    rc_p2_text = (
        "Over the past decade, the software engineering industry has witnessed an aggressive migration from monolithic "
        "codebases toward microservice architectures. Championed by hyper-scale technology corporations, the decoupled model "
        "promises organizational agility: autonomous product squads can independently build, test, and deploy fine-grained "
        "services without coordinating monolithic release cycles. Furthermore, microservices permit polyglot persistence and "
        "granular resource elasticity, ensuring that computational resources scale strictly in proportion to specific service "
        "demands.\n\n"
        "However, this architectural shift does not eliminate software complexity; it merely transposes it from the application "
        "layer to the network boundary. Where monolithic systems relied on instantaneous, in-process function calls backed by "
        "ACID database transactions, microservice ecosystems depend on fallible remote procedure calls, network hops, and "
        "eventually consistent data stores. The resulting operational friction can be staggering. Distributed latency, partial "
        "network partitions, cascading failure cascades, and elusive distributed concurrency anomalies transform production "
        "environments into unpredictable distributed state machines.\n\n"
        "Organizations that prematurely unbundle their monoliths without substantial operational maturity often suffer an "
        "inversion of agility. Engineering teams spend an inordinate share of their time wrestling with complex service meshes, "
        "implementing distributed tracing, calibrating circuit breakers, and debugging asynchronous event queues. For many "
        "enterprises with modest traffic volumes, a well-modularized monolith remains the vastly superior engineering paradigm, "
        "offering conceptual simplicity, unified observability, and transactional integrity at a fraction of the total cost of ownership."
    )
    passages.append({
        "title": rc_p2_title,
        "content": rc_p2_text,
        "topic": "Passage-Based Questions"
    })

    # P2 Questions
    add_q("Reading Comprehension", "Main Idea Identification", "EASY", -0.4,
          "What is the primary argument advanced by the author regarding microservice architecture?",
          "Decentralized microservices introduce substantial operational and networking complexity that often outweighs their benefits for organizations lacking hyper-scale needs.",
          ["Monolithic architectures are intrinsically flawed and should be eliminated from modern software development.",
           "Microservices guarantee instantaneous latency and automatic transactional consistency across all distributed endpoints.",
           "Service meshes and distributed tracing completely neutralize all networking hazards in modern software engineering."],
          "The author argues that microservices trade application simplicity for distributed networking complexity, often making a well-structured monolith more prudent.",
          passage_title=rc_p2_title)

    add_q("Reading Comprehension", "Finding Specific Information", "MEDIUM", 0.2,
          "According to the second paragraph, how does the microservices model fundamentally differ from monolithic architecture regarding execution?",
          "It replaces fast in-process method invocations with fallible network procedure calls and eventual data consistency.",
          ["It eliminates the need for containerized runtime virtualization.",
           "It restricts software engineers to a single homogeneous programming language.",
           "It requires that all database transactions execute within a single localized server CPU."],
          "The text specifically contrasts instantaneous in-process function calls and ACID transactions with fallible remote procedure calls and eventually consistent stores.",
          passage_title=rc_p2_title)

    add_q("Reading Comprehension", "Inference-Based Questions", "HARD", 1.0,
          "What does the author imply by the phrase 'inversion of agility' in the third paragraph?",
          "An architecture adopted to accelerate feature velocity paradoxically paralyzes engineering progress under operational maintenance overhead.",
          ["Developers intentionally slow down release cycles to inflate infrastructure expenditure.",
           "Agile sprint methodologies are fundamentally incompatible with continuous deployment pipelines.",
           "Software teams abandon microservices in favor of non-relational database storage engines."],
          "'Inversion of agility' means that the promise of rapid feature development is ironically inverted into slow progress bogged down by complex distributed plumbing.",
          passage_title=rc_p2_title)

    add_q("Reading Comprehension", "Contextual Vocabulary", "MEDIUM", 0.4,
          "In the first paragraph, the phrase 'polyglot persistence' refers to:",
          "The deliberate practice of utilizing diverse, specialized database technologies across different microservices to match workload requirements.",
          ["Translating source code documentation into multiple international human languages.",
           "Retaining historical software versions in cold archival tape storage.",
           "Ensuring that all software components use a unified object-relational mapping library."],
          "'Polyglot persistence' in software architecture means using different database engines suited to specific service needs.",
          passage_title=rc_p2_title)

    add_q("Reading Comprehension", "Author's Tone and Purpose", "MEDIUM", 0.3,
          "The author's primary objective in writing this passage is to:",
          "Counterbalance uncritical industry enthusiasm for microservices by highlighting their formidable operational overhead and defending modular monoliths.",
          ["Persuade enterprise architects to immediately migrate all legacy applications to cloud-native serverless functions.",
           "Provide an exhaustive mathematical proof of distributed consensus algorithms.",
           "Promote a specific commercial service mesh vendor to corporate buyers."],
          "The author seeks to provide a sober, pragmatic critique of the microservices hype, defending the practical merits of well-architected modular monoliths.",
          passage_title=rc_p2_title)

    add_q("Reading Comprehension", "Passage-Based Questions", "HARD", 0.8,
          "Based on the passage, which scenario presents the strongest justification for adopting a microservice architecture?",
          "A massive hyper-scale tech enterprise requiring independent team deployment cadence and highly disproportionate component scaling.",
          ["A seed-stage startup with two software engineers rapidly prototyping an initial minimum viable product.",
           "An enterprise internal accounting portal accessed by fifty concurrent users during business hours.",
           "A static content blogging platform hosted on shared hosting infrastructure."],
          "The passage notes that microservices were championed by hyper-scale tech giants where autonomous product squads and granular elasticity provide genuine organizational necessity.",
          passage_title=rc_p2_title)

    # Passage 3: Semiconductor Geopolitics
    rc_p3_title = "The Geopolitics of Semiconductor Manufacturing and Advanced Lithography"
    rc_p3_text = (
        "In the contemporary global economy, microprocessors serve as the foundational bedrock of technological supremacy, "
        "powering everything from consumer smartphones and autonomous vehicles to hypersonic defense systems and foundational "
        "artificial intelligence clusters. Yet, the physical supply chain responsible for fabricating advanced sub-three-nanometer "
        "semiconductors is characterized by an unprecedented, perilous degree of geographic and technological concentration.\n\n"
        "At the vanguard of this ecosystem stands Extreme Ultraviolet (EUV) lithography—a technological marvel developed through "
        "decades of international research. A single EUV tool comprises over one hundred thousand bespoke components, utilizing "
        "high-powered carbon dioxide lasers that fire at microscopic droplets of molten tin fifty thousand times per second "
        "to generate extreme ultraviolet light with a wavelength of 13.5 nanometers. Sole supplier status for this apparatus is "
        "held by a single European conglomerate, creating an inescapable chokepoint in advanced wafer fabrication.\n\n"
        "Furthermore, the actual commercial fabrication of cutting-edge chips is overwhelmingly concentrated in a handful of "
        "hyper-advanced fabrication facilities located primarily in Taiwan. This hyper-concentration exposes global commerce "
        "to acute vulnerabilities, ranging from seismic disruptions to severe geopolitical flashpoints. While major industrial "
        "powers have passed sweeping industrial subsidy packages to reshore semiconductor fabrication, semiconductor manufacturing "
        "cannot be simply replicated overnight through capital deployment alone. It demands an entrenched ecosystem of specialized "
        "materials science, precision chemical suppliers, cleanroom engineering discipline, and generational institutional knowledge."
    )
    passages.append({
        "title": rc_p3_title,
        "content": rc_p3_text,
        "topic": "Passage-Based Questions"
    })

    # P3 Questions
    add_q("Reading Comprehension", "Main Idea Identification", "MEDIUM", 0.3,
          "Which statement best encapsulates the primary focus of the passage?",
          "The extreme concentration of advanced semiconductor manufacturing and EUV lithography creates acute geopolitical and economic vulnerabilities that capital subsidies alone cannot quickly resolve.",
          ["Sub-three-nanometer microprocessors have reached physical thermodynamic limits that render future fabrication impossible.",
           "European industrial conglomerates hold an unbreakable monopoly across all phases of raw silicon mining.",
           "Autonomous vehicles and consumer electronics are the sole economic drivers of modern semiconductor research."],
          "The passage underscores the high concentration of advanced chipmaking and EUV technology, emphasizing that geopolitical risks cannot be remedied swiftly by money alone.",
          passage_title=rc_p3_title)

    add_q("Reading Comprehension", "Finding Specific Information", "EASY", -0.6,
          "What specific wavelength of light is generated by the lasers firing at molten tin droplets in EUV lithography tools?",
          "13.5 nanometers",
          ["3 nanometers", "50 nanometers", "100 nanometers"],
          "The passage explicitly states: 'to generate extreme ultraviolet light with a wavelength of 13.5 nanometers.'",
          passage_title=rc_p3_title)

    add_q("Reading Comprehension", "Inference-Based Questions", "HARD", 0.9,
          "Why does the author argue that government industrial subsidies cannot rapidly replicate semiconductor manufacturing?",
          "Fabrication requires a complex, multi-decade ecosystem of material sciences, supply chains, and specialized human capital that cannot be instantaneously bought.",
          ["Government subsidies are legally prohibited under World Trade Organization regulations.",
           "European lithography manufacturers refuse to export equipment to North America or Asia.",
           "Silicon wafer chemistry is a classified military secret protected by international treaty."],
          "The concluding sentences explain that chipmaking requires an entrenched ecosystem of materials, precision suppliers, cleanroom discipline, and generational knowledge.",
          passage_title=rc_p3_title)

    add_q("Reading Comprehension", "Contextual Vocabulary", "MEDIUM", 0.4,
          "In the context of the second paragraph, the word 'chokepoint' refers to:",
          "A critical strategic bottleneck where a single supplier or control point can restrict an entire global industry.",
          ["A fatal mechanical defect that causes wafer manufacturing tools to shut down.",
           "A steep geographic gorge where industrial water pipelines are situated.",
           "A diplomatic impasse between competing international regulatory agencies."],
          "A chokepoint is a narrow entrance or passage, metaphorically denoting an inescapable bottleneck controlled by a single supplier.",
          passage_title=rc_p3_title)

    add_q("Reading Comprehension", "Author's Tone and Purpose", "MEDIUM", 0.2,
          "The author's depiction of Extreme Ultraviolet (EUV) lithography in the second paragraph can best be described as:",
          "Impressed by its extraordinary engineering sophistication while highlighting its singular geopolitical leverage.",
          ["Skeptical of its commercial viability and unproven scientific claims.",
           "Indifferent to its technical mechanics in favor of macroeconomic policy.",
           "Critical of European regulatory bodies for restricting technological exports."],
          "The author characterizes EUV as a 'technological marvel' while underscoring that its sole-supplier status creates an inescapable global chokepoint.",
          passage_title=rc_p3_title)

    add_q("Reading Comprehension", "Passage-Based Questions", "MEDIUM", 0.5,
          "Based on the passage, what dual vulnerability threatens the concentration of cutting-edge fabrication facilities in Taiwan?",
          "Geographic seismic exposure and geopolitical instability.",
          ["Excessive local electricity tariffs and severe lack of water purification plants.",
           "Declining global demand for consumer electronics and lack of academic talent.",
           "Trade embargoes imposed by European equipment manufacturers."],
          "The text directly states: 'This hyper-concentration exposes global commerce to acute vulnerabilities, ranging from seismic disruptions to severe geopolitical flashpoints.'",
          passage_title=rc_p3_title)

    print("Section 3 (Reading Comprehension) compiled: 18 questions across 3 passages.")

    # =========================================================================
    # SECTION 4: SENTENCE CORRECTION AND FORMATION (6 Topics)
    # =========================================================================

    # 1. Error Spotting
    es_data = [
        ("Identify the grammatically INCORRECT segment: (A) The lead architect along with / (B) his senior engineering colleagues / (C) have resolved / (D) the database deadlock.",
         "(C) have resolved",
         ["(A) The lead architect along with",
          "(B) his senior engineering colleagues",
          "(D) the database deadlock"],
         "The grammatical subject is singular ('The lead architect'); parenthetical 'along with his colleagues' does not alter verb agreement. It must be 'has resolved'.",
         "MEDIUM", 0.4),
        ("Identify the grammatically INCORRECT segment: (A) Neither the product manager / (B) nor the developers / (C) was available / (D) during the emergency outage.",
         "(C) was available",
         ["(A) Neither the product manager",
          "(B) nor the developers",
          "(D) during the emergency outage"],
         "When subjects are linked by 'neither... nor', the finite verb agrees with the closer subject ('developers' -> 'were available').",
         "MEDIUM", 0.3),
        ("Identify the segment containing an error: (A) Scarcely had the build completed / (B) than the automated / (C) integration testing suite / (D) threw an unhandled exception.",
         "(B) than the automated",
         ["(A) Scarcely had the build completed",
          "(C) integration testing suite",
          "(D) threw an unhandled exception"],
         "'Scarcely had' is correlatively paired with 'when', not 'than' ('No sooner... than' vs 'Scarcely... when').",
         "HARD", 0.9),
        ("Identify the segment containing an error: (A) One of the junior engineers / (B) who was assigned to the cloud migration / (C) have failed / (D) to configure the VPC peering correctly.",
         "(C) have failed",
         ["(A) One of the junior engineers",
          "(B) who was assigned to the cloud migration",
          "(D) to configure the VPC peering correctly"],
         "The subject of the main predicate is 'One' ('One of the junior engineers... has failed'), requiring a singular verb.",
         "EASY", -0.5),
        ("Identify the error: (A) Being an experienced systems programmer, / (B) the multithreading bug / (C) was identified / (D) within ten minutes of debugging.",
         "(A) Being an experienced systems programmer,",
         ["(B) the multithreading bug",
          "(C) was identified",
          "(D) within ten minutes of debugging"],
         "Dangling participle error: 'Being an experienced systems programmer' grammatically modifies the immediate subject 'the multithreading bug', which cannot be a programmer.",
         "HARD", 1.1),
        ("Identify the segment with an error: (A) She is one of those researchers / (B) who has dedicated / (C) their careers to / (D) solving algorithmic fairness.",
         "(B) who has dedicated",
         ["(A) She is one of those researchers",
          "(C) their careers to",
          "(D) solving algorithmic fairness"],
         "In relative clauses preceded by 'one of those [plural noun] who', the relative pronoun 'who' refers to the plural antecedent ('researchers'), requiring plural verb 'have dedicated'.",
         "HARD", 1.0),
        ("Identify the error: (A) The team completed the data ingestion pipeline / (B) more quicker than / (C) anticipated by / (D) the client's technical directors.",
         "(B) more quicker than",
         ["(A) The team completed the data ingestion pipeline",
          "(C) anticipated by",
          "(D) the client's technical directors"],
         "Double comparative error: 'quicker' is already comparative; using 'more quicker' is redundant and ungrammatical.",
         "EASY", -0.8),
        ("Identify the error: (A) Despite of the severe server load, / (B) the cache layer maintained / (C) sub-millisecond response times / (D) across all regions.",
         "(A) Despite of the severe server load,",
         ["(B) the cache layer maintained",
          "(C) sub-millisecond response times",
          "(D) across all regions"],
         "'Despite' is a preposition that never takes 'of' ('In spite of' vs 'Despite').",
         "EASY", -0.7),
        ("Identify the error: (A) Each student must submit / (B) their completed assignment / (C) before the proctor / (D) rings the final bell.",
         "(B) their completed assignment",
         ["(A) Each student must submit",
          "(C) before the proctor",
          "(D) rings the final bell"],
         "In formal prescriptive grammar, singular indefinite antecedent 'Each student' aligns with singular pronoun 'his or her assignment'.",
         "MEDIUM", 0.5),
        ("Identify the error: (A) The director requested that / (B) every employee is present / (C) at the urgent / (D) townhall meeting.",
         "(B) every employee is present",
         ["(A) The director requested that",
          "(C) at the urgent",
          "(D) townhall meeting"],
         "Subjunctive mood after verbs of demanding or requesting ('requested that...') takes the bare infinitive ('be present', not 'is present').",
         "HARD", 1.2),
    ]
    for text, c, w, exp, diff, irt in es_data:
        add_q("Sentence Correction and Formation", "Error Spotting", diff, irt, text, c, w, exp)

    # 2. Sentence Improvement
    si_data = [
        ("Improve the underlined phrase: 'The research scientist had scarcely began her keynote when the projector failed.'",
         "had scarcely begun",
         ["had scarcely began", "had scarcely been began", "scarcely had began"],
         "Past perfect auxiliary 'had' requires the past participle 'begun', not simple past 'began'.",
         "EASY", -0.6),
        ("Improve the underlined phrase: 'He not only mastered C++ but also Python programming.'",
         "mastered not only C++ but also Python programming.",
         ["He not only mastered C++ but also Python programming.",
          "Not only he mastered C++ but also Python.",
          "He mastered not only C++ but Python also."],
         "Parallel structure: 'not only' and 'but also' should balance equivalent syntactic elements (noun phrases 'C++' and 'Python programming').",
         "MEDIUM", 0.4),
        ("Improve the underlined phrase: 'If I was the engineering manager, I would mandate comprehensive integration tests.'",
         "If I were the engineering manager,",
         ["If I was the engineering manager,",
          "If I had been the engineering manager,",
          "Were I was the engineering manager,"],
         "Hypothetical conditional clauses take the subjunctive mood 'were', regardless of grammatical person.",
         "MEDIUM", 0.3),
        ("Improve the underlined phrase: 'The throughput of the new database cluster is superior than the legacy deployment.'",
         "superior to that of the legacy deployment.",
         ["superior than the legacy deployment.",
          "superior to the legacy deployment.",
          "more superior than the legacy deployment."],
         "Latin comparatives (superior, inferior, prior) take 'to', not 'than'; furthermore, comparing 'throughput' requires 'that of'.",
         "HARD", 0.9),
        ("Improve the underlined phrase: 'Due to he was ill, the senior proctor missed the certification exam.'",
         "Because he was ill,",
         ["Due to he was ill,",
          "Due to being ill,",
          "Owing to he was ill,"],
         "'Due to' is a prepositional phrase followed by a noun phrase, not a finite clause with a subject and verb; 'Because' functions as a subordinating conjunction.",
         "EASY", -0.5),
        ("Improve the underlined phrase: 'No sooner the code was pushed, than the automated linter reported twenty syntax errors.'",
         "No sooner was the code pushed than",
         ["No sooner the code was pushed, than",
          "No sooner had the code pushed when",
          "Hardly was the code pushed than"],
         "Negative time adverbial 'No sooner' at the beginning of a clause triggers subject-auxiliary inversion ('No sooner was/had... than').",
         "HARD", 0.8),
        ("Improve the underlined phrase: 'The architect worked late in order to avoid that any runtime memory leaks occurred.'",
         "in order to prevent runtime memory leaks.",
         ["in order to avoid that any runtime memory leaks occurred.",
          "so that to avoid runtime memory leaks.",
          "in order to avoiding runtime memory leaks."],
         "Concise and idiomatic phrasing replaces clumsy clause with infinitive of purpose: 'in order to prevent runtime memory leaks'.",
         "MEDIUM", 0.2),
        ("Improve the underlined phrase: 'Neither of the two candidates have completed their technical challenge.'",
         "has completed his or her technical challenge.",
         ["have completed their technical challenge.",
          "have completed his technical challenge.",
          "are completing their technical challenge."],
         "'Neither' of two takes a singular verb 'has completed' and singular pronoun in formal grammar.",
         "MEDIUM", 0.5),
        ("Improve the underlined phrase: 'She was so exhausted that she could not scarcely keep her eyes open.'",
         "she could scarcely keep her eyes open.",
         ["she could not scarcely keep her eyes open.",
          "she could not hardly keep her eyes open.",
          "she could scarcely not keep her eyes open."],
         "Double negative: 'scarcely' already possesses a negative meaning, so combining it with 'not' creates an erroneous double negative.",
         "EASY", -0.7),
        ("Improve the underlined phrase: 'Had the team took proper backups, the data recovery would have been instantaneous.'",
         "Had the team taken proper backups,",
         ["Had the team took proper backups,",
          "If the team took proper backups,",
          "Had the team been taking proper backups,"],
         "Inverted third conditional requires past participle 'taken' after auxiliary 'Had'.",
         "EASY", -0.4),
    ]
    for text, c, w, exp, diff, irt in si_data:
        add_q("Sentence Correction and Formation", "Sentence Improvement", diff, irt, text, c, w, exp)

    # 3. Sentence Completion
    sc_data = [
        ("The software architect's proposal was so _____ that even the most skeptical executives were convinced of its feasibility.",
         "cogent", ["vague", "superficial", "antiquated"],
         "'Cogent' means clear, logical, and convincingly persuasive.",
         "EASY", -0.5),
        ("Although the data scientists identified a promising correlation, they remained _____ regarding causal conclusions until further replication studies were completed.",
         "circumspect", ["reckless", "eager", "complacent"],
         "'Circumspect' means wary, cautious, and unwilling to take unconsidered risks.",
         "MEDIUM", 0.3),
        ("The startup's financial situation was remarkably _____; a single delayed enterprise contract could precipitate immediate bankruptcy.",
         "precarious", ["invulnerable", "flourishing", "stable"],
         "'Precarious' denotes a state of insecurity or imminent danger of collapse.",
         "EASY", -0.6),
        ("Far from being _____, the committee's deliberations were characterized by intense, acrimonious ideological dispute.",
         "harmonious", ["fractious", "contentious", "chaotic"],
         "'Far from being [X]' signals an antonym to 'intense, acrimonious dispute'; 'harmonious' is the precise fit.",
         "MEDIUM", 0.4),
        ("The engineer's explanation was intentionally _____, crafted to obscure the critical configuration blunder that caused the outage.",
         "obfuscatory", ["transparent", "lucid", "candid"],
         "'Obfuscatory' means intended to make something obscure, unclear, or unintelligible.",
         "HARD", 0.9),
        ("Because the legacy codebase was so _____, modifying a single routing parameter frequently caused unpredictable regressions in unrelated modules.",
         "labyrinthine", ["modular", "streamlined", "transparent"],
         "'Labyrinthine' means complicated, tortuous, and maze-like.",
         "MEDIUM", 0.2),
        ("The security researcher received widespread _____ for responsibly disclosing the zero-day cryptographic flaw.",
         "accolades", ["rebukes", "indictments", "censure"],
         "'Accolades' denotes praise, honor, or public commendation for merit.",
         "EASY", -0.7),
        ("The executive's promise to distribute equity grants turned out to be purely _____, existing only to mollify restless early employees.",
         "chimerical", ["tangible", "binding", "lucrative"],
         "'Chimerical' means illusory, imaginary, or impossible to realize in practice.",
         "HARD", 1.1),
        ("Despite the team's relentless effort to _____ the damage from the breach, sensitive credentials were leaked online.",
         "mitigate", ["exacerbate", "augment", "provoke"],
         "'Mitigate' means to make less severe, serious, or painful.",
         "EASY", -0.8),
        ("The new compliance regulation is considered _____ by engineering managers because it imposes endless bureaucratic paperwork without enhancing security.",
         "onerous", ["efficacious", "lucrative", "salutary"],
         "'Onerous' describes an obligation or task that involves heavy effort and burdensome difficulty.",
         "MEDIUM", 0.5),
    ]
    for text, c, w, exp, diff, irt in sc_data:
        add_q("Sentence Correction and Formation", "Sentence Completion", diff, irt, text, c, w, exp)

    # 4. Sentence Rearrangement
    sr_data = [
        ("Rearrange the fragments into a grammatically coherent sentence: (P) the distributed database / (Q) achieves high availability / (R) by replicating data partitions / (S) across three geographic regions",
         "P - Q - R - S",
         ["Q - P - S - R", "R - S - P - Q", "S - R - Q - P"],
         "Subject 'The distributed database' (P) + verb/predicate 'achieves high availability' (Q) + instrumental clause 'by replicating data partitions' (R) + prepositional location 'across three geographic regions' (S).",
         "EASY", -0.7),
        ("Rearrange into a coherent sentence: (P) without comprehensive telemetry / (Q) debugging production incidents / (R) is akin to / (S) navigating a storm without radar",
         "Q - P - R - S",
         ["P - S - Q - R", "R - S - Q - P", "Q - R - S - P"],
         "Gerund subject phrase 'Debugging production incidents' (Q) + prepositional qualifier 'without comprehensive telemetry' (P) + copula 'is akin to' (R) + metaphorical complement 'navigating a storm without radar' (S).",
         "MEDIUM", 0.2),
        ("Rearrange: (P) that quantum algorithms / (Q) theoretical physicists demonstrate / (R) will solve optimization problems / (S) exponentially faster than classical computers",
         "Q - P - R - S",
         ["P - R - Q - S", "R - S - P - Q", "S - Q - P - R"],
         "Subject 'Theoretical physicists demonstrate' (Q) + noun clause 'that quantum algorithms' (P) + predicate 'will solve optimization problems' (R) + comparative phrase 'exponentially faster than classical computers' (S).",
         "MEDIUM", 0.3),
        ("Rearrange: (P) was rejected by the architectural committee / (Q) because it introduced / (R) the proposed micro-frontend refactor / (S) excessive bundle fragmentation",
         "R - P - Q - S",
         ["P - R - Q - S", "Q - S - R - P", "R - Q - S - P"],
         "Subject 'The proposed micro-frontend refactor' (R) + passive verb 'was rejected by the architectural committee' (P) + conjunction 'because it introduced' (Q) + direct object 'excessive bundle fragmentation' (S).",
         "EASY", -0.5),
        ("Rearrange: (P) to prevent data exfiltration / (Q) strict network boundary access controls / (R) must be enforced / (S) by infrastructure engineers",
         "P - Q - R - S",
         ["Q - R - S - P", "R - S - P - Q", "S - R - Q - P"],
         "Infinitive of purpose 'To prevent data exfiltration' (P) + subject 'strict network boundary access controls' (Q) + modal passive 'must be enforced' (R) + agent 'by infrastructure engineers' (S).",
         "MEDIUM", 0.1),
        ("Rearrange: (P) requiring immediate intervention / (Q) the sudden drop in transaction throughput / (R) was flagged as an anomaly / (S) by the automated monitoring daemon",
         "Q - R - S - P",
         ["R - S - Q - P", "P - Q - S - R", "Q - P - R - S"],
         "Subject 'The sudden drop in transaction throughput' (Q) + verb 'was flagged as an anomaly' (R) + agent 'by the automated monitoring daemon' (S) + participial modifier 'requiring immediate intervention' (P).",
         "MEDIUM", 0.4),
        ("Rearrange: (P) have revolutionized clinical genomics / (Q) high-throughput sequencing technologies / (R) by enabling rapid decoding / (S) of complex human genomes",
         "Q - P - R - S",
         ["P - Q - R - S", "R - S - Q - P", "Q - R - S - P"],
         "Subject 'High-throughput sequencing technologies' (Q) + predicate 'have revolutionized clinical genomics' (P) + means 'by enabling rapid decoding' (R) + object 'of complex human genomes' (S).",
         "EASY", -0.6),
        ("Rearrange: (P) an immutable audit trail / (Q) provides compliance officers with / (R) cryptographic hashing / (S) of all financial ledger transactions",
         "R - S - Q - P",
         ["Q - P - R - S", "P - Q - R - S", "S - R - Q - P"],
         "Subject 'Cryptographic hashing' (R) + prepositional modifier 'of all financial ledger transactions' (S) + verb 'provides compliance officers with' (Q) + object 'an immutable audit trail' (P).",
         "HARD", 0.8),
        ("Rearrange: (P) to ensure graceful degradation / (Q) circuit breakers are implemented / (R) when downstream dependencies / (S) experience catastrophic latency",
         "Q - P - R - S",
         ["P - R - S - Q", "R - S - Q - P", "Q - R - S - P"],
         "Main clause 'Circuit breakers are implemented' (Q) + purpose 'to ensure graceful degradation' (P) + temporal conditional 'when downstream dependencies' (R) + predicate 'experience catastrophic latency' (S).",
         "MEDIUM", 0.5),
        ("Rearrange: (P) rather than an incremental update / (Q) represents a foundational paradigm shift / (R) the adoption of generative AI / (S) in enterprise software",
         "R - S - Q - P",
         ["Q - P - R - S", "P - Q - R - S", "R - Q - P - S"],
         "Subject 'The adoption of generative AI' (R) + domain 'in enterprise software' (S) + predicate 'represents a foundational paradigm shift' (Q) + contrastive modifier 'rather than an incremental update' (P).",
         "HARD", 0.9),
    ]
    for text, c, w, exp, diff, irt in sr_data:
        add_q("Sentence Correction and Formation", "Sentence Rearrangement", diff, irt, text, c, w, exp)

    # 5. Fill in the Blanks
    fitb_data = [
        ("The newly deployed machine learning model displayed remarkable _____, accurately categorizing ambiguous medical imagery that had confounded junior radiologists.",
         "acuity", ["indifference", "lethargy", "inertia"],
         "'Acuity' denotes sharpness or keenness of thought, vision, or perception.",
         "MEDIUM", 0.3),
        ("Unless the engineering team acts with greater _____, the project will inevitably fall behind schedule.",
         "alacrity", ["reluctance", "complacency", "torpor"],
         "'Alacrity' means brisk and cheerful readiness, promptness, or speed.",
         "MEDIUM", 0.4),
        ("The company's marketing claims were deemed _____ by the consumer protection bureau after independent laboratory tests disproved every performance metric.",
         "fraudulent", ["verifiable", "authentic", "unimpeachable"],
         "'Fraudulent' means obtained, done by, or involving deception or criminal fraud.",
         "EASY", -0.7),
        ("To maintain system stability during traffic surges, the API gateway automatically drops unauthenticated requests to _____ server overload.",
         "avert", ["precipitate", "catalyze", "instigate"],
         "'Avert' means to prevent or ward off an undesirable occurrence.",
         "EASY", -0.5),
        ("The lead architect's review of the pull request was characteristically _____; he dissected every algorithmic inefficiency with surgical precision.",
         "incisive", ["blunt", "superficial", "evasive"],
         "'Incisive' means intelligently analytical and clear-thinking; cutting directly to the core.",
         "HARD", 0.8),
        ("The executive was widely criticized for his _____ management style, arbitrarily altering technical priorities without consulting senior engineers.",
         "capricious", ["steadfast", "methodical", "equitable"],
         "'Capricious' means given to sudden and unaccountable changes of mood or behavior; erratic.",
         "HARD", 0.9),
        ("A robust automated test suite provides developers with the _____ to refactor mission-critical modules without fear of silent regressions.",
         "confidence", ["hesitation", "apathy", "trepidation"],
         "'Confidence' provides positive psychological assurance, contrasting with fear of regressions.",
         "EASY", -0.8),
        ("The security researcher uncovered a _____ vulnerability in the legacy cryptographic hashing library that had gone unnoticed for a decade.",
         "latent", ["manifest", "salient", "blatant"],
         "'Latent' means existing but not yet developed or manifest; hidden or concealed.",
         "MEDIUM", 0.5),
        ("Because the startup had burned through its venture funding, the founders had to adopt a _____ operational budget.",
         "spartan", ["lavish", "prodigal", "luxurious"],
         "'Spartan' means showing indifference to comfort or luxury; rigorously austere or frugal.",
         "MEDIUM", 0.2),
        ("The academic committee praised the dissertation for its _____ scholarship, citing its exhaustive analysis of over five hundred historical manuscripts.",
         "erudite", ["cursory", "pedestrian", "slipshod"],
         "'Erudite' means having or showing profound knowledge and erudition; scholarly.",
         "HARD", 1.0),
    ]
    for text, c, w, exp, diff, irt in fitb_data:
        add_q("Sentence Correction and Formation", "Fill in the Blanks", diff, irt, text, c, w, exp)

    # 6. Phrase Replacement
    pr_data = [
        ("Replace the bracketed phrase: 'The senior architect decided to [call in question] the veracity of the vendor's benchmark claims.'",
         "call into question",
         ["call at question", "call on question", "call for question"],
         "The standard English idiom is 'to call into question', meaning to express doubt about the validity or honesty of something.",
         "MEDIUM", 0.3),
        ("Replace the bracketed phrase: 'The project manager asked the team to [make up for lost time] by scheduling an extra refinement session.'",
         "make up for lost time",
         ["make out for lost time", "make over lost time", "make up lost time with"],
         "'Make up for lost time' is the correct idiomatic phrase meaning to do something swiftly because of previous delays.",
         "EASY", -0.6),
        ("Replace the bracketed phrase: 'The engineering lead was determined to [nip the bug in the bud] before it reached the staging cluster.'",
         "nip the bug in the bud",
         ["nip the bug at the bud", "nip the bug on the bud", "nip the bug from the bud"],
         "The idiom is 'to nip (something) in the bud', meaning to stop something in its early stages before it can develop into a major problem.",
         "EASY", -0.5),
        ("Replace the bracketed phrase: 'The company's legal counsel advised us to [comply by] the new European privacy directives.'",
         "comply with",
         ["comply to", "comply in", "comply about"],
         "'Comply' is collocated with the preposition 'with' ('comply with rules/directives').",
         "EASY", -0.7),
        ("Replace the bracketed phrase: 'The junior engineer's unorthodox algorithm [flew in face of] conventional dynamic programming practices.'",
         "flew in the face of",
         ["flew on the face of", "flew at face of", "flew into face of"],
         "The established idiom is 'to fly in the face of', meaning to challenge or disagree directly with conventional norms or beliefs.",
         "HARD", 0.8),
        ("Replace the bracketed phrase: 'The DevOps lead decided to [put a stop at] unapproved manual database interventions.'",
         "put a stop to",
         ["put a stop on", "put a stop in", "put an end at"],
         "The correct prepositional idiom is 'to put a stop to (something)'.",
         "EASY", -0.8),
        ("Replace the bracketed phrase: 'The distributed systems team was able to [turn tables on] their competitors by releasing an open-source alternative.'",
         "turn the tables on",
         ["turn table against", "turn over tables on", "turn tables upon"],
         "The idiom is 'to turn the tables on', meaning to reverse a situation so that one gains an advantage over a competitor or adversary.",
         "MEDIUM", 0.4),
        ("Replace the bracketed phrase: 'The CEO's sudden resignation [caught the board of directors off guarded].'",
         "caught the board of directors off guard",
         ["caught the board of directors off guarding", "caught the board of directors at off guard", "caught the board of directors offly guarded"],
         "The correct idiom is 'to catch someone off guard', meaning to surprise someone in a vulnerable or unprepared state.",
         "EASY", -0.6),
        ("Replace the bracketed phrase: 'The security committee recommended [to take a leaf from their book] regarding zero-trust architecture.'",
         "taking a leaf out of their book",
         ["to take a leaf off their book", "taking a leaf in their book", "to take leaf from book"],
         "The established idiom is 'to take a leaf out of someone's book', meaning to imitate or adopt someone's successful behavior.",
         "HARD", 0.9),
        ("Replace the bracketed phrase: 'The team worked [against clock] to patch the zero-day exploit before disclosure.'",
         "against the clock",
         ["against clock time", "upon the clock", "towards the clock"],
         "The standard idiom is 'against the clock', meaning working with great speed to finish before a deadline.",
         "EASY", -0.7),
    ]
    for text, c, w, exp, diff, irt in pr_data:
        add_q("Sentence Correction and Formation", "Phrase Replacement", diff, irt, text, c, w, exp)

    print("Section 4 (Sentence Correction and Formation) compiled: 60 questions.")

    # =========================================================================
    # SECTION 5: VERBAL REASONING (6 Topics)
    # =========================================================================

    # 1. Para Jumbles
    pj_data = [
        ("Rearrange into a coherent paragraph:\n(A) Consequently, organizations adopting cloud-native patterns must rethink legacy perimeter security.\n(B) In modern distributed microservices, network boundaries have become increasingly porous.\n(C) Zero-trust architecture mandates that every request be authenticated, authorized, and encrypted regardless of origin.\n(D) Rather than trusting internal networks implicitly, verification must occur continuously at the service mesh layer.",
         "B - A - C - D",
         ["A - B - C - D", "B - D - C - A", "C - D - B - A"],
         "Sentence B introduces the opening premise (porous network boundaries). Sentence A states the consequence (rethinking legacy security). Sentence C introduces the specific solution (Zero-trust architecture). Sentence D elaborates how zero trust operates in practice.",
         "MEDIUM", 0.4),
        ("Rearrange into a coherent paragraph:\n(A) This computational bottleneck severely limits real-time image processing on mobile hardware.\n(B) Deep convolutional networks require billions of floating-point operations per forward inference pass.\n(C) Model quantization and weight pruning have emerged as essential techniques to mitigate this constraint.\n(D) By converting 32-bit floating-point weights into 8-bit integers, engineers achieve dramatic latency reductions.",
         "B - A - C - D",
         ["A - B - C - D", "B - C - D - A", "C - D - B - A"],
         "Sentence B presents the fundamental computational load. Sentence A refers to 'This computational bottleneck'. Sentence C presents the solution ('techniques to mitigate this constraint'). Sentence D specifies how quantization reduces latency.",
         "EASY", -0.5),
        ("Rearrange into a coherent paragraph:\n(A) When cache stampedes occur, hundreds of concurrent threads attempt to recalculate the same expired key simultaneously.\n(B) Caching is one of the most effective strategies for reducing relational database query load.\n(C) Distributed locking with probabilistic early expiration effectively shields the database during peak cache invalidations.\n(D) However, naive cache invalidation strategies introduce severe vulnerability to stampede conditions.",
         "B - D - A - C",
         ["B - A - D - C", "D - A - C - B", "A - D - B - C"],
         "Sentence B introduces the broad utility of caching. Sentence D introduces the contrast ('However, naive cache invalidation...'). Sentence A explains what happens when a cache stampede occurs. Sentence C provides the engineering countermeasure.",
         "MEDIUM", 0.3),
        ("Rearrange into a coherent paragraph:\n(A) Without automated rollback mechanisms, human operators must manually diagnose and revert offending revisions under severe pressure.\n(B) Continuous delivery enables engineering squads to ship incremental value to production multiple times per day.\n(C) Yet, high release velocity inevitably increases the statistical likelihood of introducing unexpected regression faults.\n(D) Automated canary analysis mitigates this hazard by evaluating telemetry against production baselines before full rollout.",
         "B - C - A - D",
         ["B - D - C - A", "C - B - A - D", "A - B - C - D"],
         "Sentence B defines continuous delivery benefits. Sentence C introduces the downside ('Yet, high release velocity...'). Sentence A elaborates the risk of manual reversion. Sentence D introduces canary analysis as the mitigation.",
         "HARD", 0.8),
        ("Rearrange into a coherent paragraph:\n(A) Monolithic relational databases enforce strict ACID guarantees across all tables.\n(B) As organizations scale horizontally, maintaining synchronous distributed transactions across geographic regions becomes computationally prohibitive.\n(C) Consequently, modern distributed data architectures frequently adopt eventual consistency models.\n(D) Brewer's CAP theorem formalizes this fundamental trade-off between consistency, availability, and partition tolerance.",
         "A - B - D - C",
         ["A - C - D - B", "B - A - D - C", "D - A - B - C"],
         "Sentence A introduces monolithic ACID baseline. Sentence B highlights scaling limitations. Sentence D introduces the theoretical framework (CAP theorem). Sentence C delivers the industry consequence (eventual consistency).",
         "HARD", 0.9),
    ]
    for text, c, w, exp, diff, irt in pj_data:
        add_q("Verbal Reasoning", "Para Jumbles", diff, irt, text, c, w, exp)

    # 2. Para Completion
    pc_data = [
        ("Select the sentence that most logically completes the paragraph:\n'The advent of large language models has fundamentally altered the economics of software development. While boilerplate code generation and syntax conversion can now be automated in seconds, system architectural design, fault tolerance modeling, and security auditing still demand deep human domain expertise. Consequently, future software engineering roles will not be eliminated; rather, _____.'",
         "they will evolve toward higher-order architectural synthesis, verification, and ethical problem definition.",
         ["they will be entirely replaced by autonomous AI programming agents within twelve months.",
          "programmers will abandon high-level programming languages to write machine assembly code manually.",
          "enterprises will eliminate software quality assurance teams completely."],
         "The paragraph contrasts automated syntax/boilerplate with human-dependent architecture, logically concluding that engineering roles will evolve toward higher-order conceptual synthesis and verification.",
         "MEDIUM", 0.3),
        ("Select the sentence that most logically completes the paragraph:\n'Modern operating systems employ virtual memory management to provide processes with the illusion of vast, contiguous address spaces. When physical RAM is exhausted, pages are swapped out to secondary persistent storage. However, secondary storage latency is orders of magnitude slower than semiconductor RAM. Therefore, when memory overcommitment triggers constant page faulting, _____.'",
         "the system enters a thrashing state where CPU cycles are consumed almost entirely by paging overhead.",
         ["the computer's clock frequency increases exponentially to balance the load.",
          "all active network sockets immediately close and terminate the operating system.",
          "the physical RAM magically expands through dynamic silicon overclocking."],
         "Paging overhead caused by excessive swapping is the textbook definition of thrashing, which paralyzes CPU execution.",
         "EASY", -0.5),
        ("Select the sentence that most logically completes the paragraph:\n'Relational databases rely on sophisticated query optimizers to transform high-level declarative SQL into efficient execution plans. The optimizer generates candidate plans, estimating the cost of index scans, nested loops, and hash joins using statistical histograms. However, when database statistics become stale or unrepresentative of real data distributions, _____.'",
         "the optimizer may select catastrophic execution plans that result in severe query degradation.",
         ["the database server automatically shuts down all read and write connections.",
          "all table indexes are immediately dropped and deleted from disk storage.",
          "the SQL engine rewrites the queries in non-relational document notation."],
         "Stale statistics cause the cost-based optimizer to make erroneous assumptions, leading to catastrophic full-table scans or poor join selections.",
         "HARD", 0.8),
    ]
    for text, c, w, exp, diff, irt in pc_data:
        add_q("Verbal Reasoning", "Para Completion", diff, irt, text, c, w, exp)

    # 3. Logical Sequence of Sentences
    lss_data = [
        ("Determine the logical sequence of the given propositions:\n1. The server CPU utilization reached 100% capacity.\n2. Inbound HTTP traffic experienced an unexpected tenfold surge due to a flash sale.\n3. The automated horizontal pod autoscaler provisioned twenty additional replicas.\n4. System latency stabilized back to normal sub-second baselines.",
         "2 -> 1 -> 3 -> 4",
         ["1 -> 2 -> 3 -> 4", "2 -> 3 -> 1 -> 4", "3 -> 2 -> 1 -> 4"],
         "Chronological and causal sequence: The unexpected traffic surge (2) causes CPU to reach 100% (1), which triggers the autoscaler to provision replicas (3), leading to latency stabilization (4).",
         "EASY", -0.6),
        ("Determine the logical deductive sequence:\n1. Cryptographic hash functions must be collision-resistant.\n2. SHA-1 was proven vulnerable to practical collision attacks in 2017.\n3. Industry security standards deprecated SHA-1 in favor of SHA-256.\n4. Any algorithm vulnerable to collisions cannot guarantee data integrity.",
         "1 -> 4 -> 2 -> 3",
         ["2 -> 3 -> 1 -> 4", "1 -> 2 -> 4 -> 3", "4 -> 1 -> 3 -> 2"],
         "General principle (1), corollary rationale (4), empirical real-world event (2), industry standardization response (3).",
         "MEDIUM", 0.4),
    ]
    for text, c, w, exp, diff, irt in lss_data:
        add_q("Verbal Reasoning", "Logical Sequence of Sentences", diff, irt, text, c, w, exp)

    # 4. Statement and Assumption
    sa_data = [
        ("Statement: 'To reduce deployment friction and eliminate environment drift, our engineering division will containerize all backend microservices.'\n\nAssumption I: Containerization ensures consistent execution environments across development and production.\nAssumption II: Traditional virtual machines are legally prohibited by cloud service providers.",
         "Only Assumption I is implicit",
         ["Only Assumption II is implicit",
          "Both Assumptions I and II are implicit",
          "Neither Assumption I nor II is implicit"],
         "The initiative assumes that containerization delivers environment consistency (Assumption I). There is zero premise suggesting that VMs are legally prohibited (Assumption II is false and unwarranted).",
         "EASY", -0.5),
        ("Statement: 'The company has decided to transition all corporate laptops to biometric authentication to enhance enterprise cybersecurity.'\n\nAssumption I: Biometric authentication provides stronger access control than conventional alphanumeric passwords alone.\nAssumption II: Employees are technically incapable of memorizing complex passwords.",
         "Only Assumption I is implicit",
         ["Only Assumption II is implicit",
          "Both Assumptions I and II are implicit",
          "Neither Assumption I nor II is implicit"],
         "The transition to biometrics assumes enhanced security efficacy (Assumption I). It does not assume employees are incapable of memorization (Assumption II is an unfounded generalization).",
         "MEDIUM", 0.2),
        ("Statement: 'Implementing automated unit tests for every pull request will decrease our mean time to resolve production bugs.'\n\nAssumption I: Automated unit tests can detect regressions early before code reaches production.\nAssumption II: Production bugs are exclusively caused by junior developers.",
         "Only Assumption I is implicit",
         ["Only Assumption II is implicit",
          "Both Assumptions I and II are implicit",
          "Neither Assumption I nor II is implicit"],
         "Assumption I is the foundational rationale for continuous testing. Assumption II is an unstated, absurd attribution of blame.",
         "EASY", -0.6),
    ]
    for text, c, w, exp, diff, irt in sa_data:
        add_q("Verbal Reasoning", "Statement and Assumption", diff, irt, text, c, w, exp)

    # 5. Statement and Conclusion
    scon_data = [
        ("Statement: All distributed systems subject to network partitioning must choose between strict data consistency and high availability.\nSystem X is a distributed ledger deployed across three continents that guarantees 100% continuous write availability during partitions.\n\nConclusion I: System X cannot guarantee strict linearizable consistency during network partitions.\nConclusion II: System X violates the fundamental laws of thermodynamics.",
         "Only Conclusion I logically follows",
         ["Only Conclusion II logically follows",
          "Both Conclusions I and II follow",
          "Neither Conclusion I nor II follows"],
         "Per Brewer's theorem in the statement, if System X guarantees availability during partitions, it must trade off strict consistency (Conclusion I follows). Thermodynamics is irrelevant (Conclusion II is absurd).",
         "MEDIUM", 0.3),
        ("Statement: Candidates who clear the technical assessment must score above the 80th percentile in algorithmic reasoning and submit clean, documented code.\nCandidate A scored in the 92nd percentile in algorithmic reasoning, but his code was devoid of documentation and contained memory leaks.\n\nConclusion I: Candidate A will not clear the technical assessment based on the stated criteria.\nConclusion II: Candidate A is unsuitable for any technology career.",
         "Only Conclusion I logically follows",
         ["Only Conclusion II logically follows",
          "Both Conclusions I and II follow",
          "Neither Conclusion I nor II follows"],
         "Both criteria are conjunctively required; failing the documentation/cleanliness requirement means he will not clear this assessment (Conclusion I follows). Conclusion II is an extreme, unwarranted extrapolation.",
         "EASY", -0.7),
    ]
    for text, c, w, exp, diff, irt in scon_data:
        add_q("Verbal Reasoning", "Statement and Conclusion", diff, irt, text, c, w, exp)

    # 6. Course of Action
    coa_data = [
        ("Problem: A critical zero-day remote code execution vulnerability has been publicly disclosed in an open-source logging library utilized across all company microservices.\n\nCourse of Action I: Immediately identify all running services utilizing the vulnerable library, apply the vendor patch, and rotate all database credentials.\nCourse of Action II: Disconnect all enterprise servers from the power grid and permanently delete the source code repositories.",
         "Only Course of Action I is appropriate",
         ["Only Course of Action II is appropriate",
          "Both Courses of Action I and II are appropriate",
          "Neither Course of Action I nor II is appropriate"],
         "Course I represents standard, proportionate, and urgent incident remediation. Course II is catastrophic and destructive.",
         "EASY", -0.8),
        ("Problem: During a high-profile campus placement drive, fifty percent of participating students failed the quantitative aptitude round due to severe time mismanagement.\n\nCourse of Action I: The placement training cell should organize structured workshops on mental math shortcuts, time allocation strategies, and mock timed assessments.\nCourse of Action II: The college should formally petition tech enterprises to remove all aptitude screening rounds from campus hiring.",
         "Only Course of Action I is appropriate",
         ["Only Course of Action II is appropriate",
          "Both Courses of Action I and II are appropriate",
          "Neither Course of Action I nor II is appropriate"],
         "Course I addresses the root cause via constructive pedagogical training. Course II is unrealistic and outside university jurisdiction.",
         "EASY", -0.6),
    ]
    for text, c, w, exp, diff, irt in coa_data:
        add_q("Verbal Reasoning", "Course of Action", diff, irt, text, c, w, exp)

    print("Section 5 (Verbal Reasoning) compiled: 17 questions.")

    # =========================================================================
    # SECTION 6: CLOZE TEST (4 Topics & Cloze Passage)
    # =========================================================================

    cloze_p1_title = "The Architecture of Containerization and Namespace Isolation"
    cloze_p1_text = (
        "Containerization has revolutionized enterprise software deployment by packaging applications alongside their "
        "runtime dependencies into lightweight, immutable container images. Unlike legacy hypervisors that instantiate a full "
        "guest operating system, containers execute directly on the host operating system kernel, resulting in significantly "
        "reduced resource overhead and near-instantaneous startup latencies. To ensure robust multi-tenant boundaries, "
        "the Linux kernel relies on namespaces to partition kernel resources and control groups (cgroups) to enforce "
        "strict CPU, memory, and I/O allocation limits. Nevertheless, because all container instances share a single underlying "
        "kernel, a privilege escalation flaw in kernel code presents a tangible risk of container breakout."
    )
    passages.append({
        "title": cloze_p1_title,
        "content": cloze_p1_text,
        "topic": "Cloze Test"
    })

    add_q("Cloze Test", "Single-Blank Cloze Test", "EASY", -0.5,
          "Complete the blank in the sentence: 'Unlike legacy hypervisors that instantiate a full guest operating system, containers execute directly on the host kernel, resulting in significantly reduced resource _____ and near-instantaneous startup latencies.'",
          "overhead",
          ["abundance", "proliferation", "deficiency"],
          "'Overhead' refers to the excessive computing resources (CPU, RAM) consumed by running separate guest operating systems.",
          passage_title=cloze_p1_title)

    add_q("Cloze Test", "Multiple-Blank Cloze Test", "MEDIUM", 0.3,
          "Select the word pair that accurately completes the passage blanks: 'To ensure robust multi-tenant boundaries, the Linux kernel relies on namespaces to _____ kernel resources and control groups to _____ CPU and memory allocation limits.'",
          "partition ... enforce",
          ["amalgamate ... abolish", "obfuscate ... ignore", "duplicate ... expand"],
          "Namespaces 'partition' (isolate/separate) visibility, while cgroups 'enforce' (apply/govern) resource limits.",
          passage_title=cloze_p1_title)

    add_q("Cloze Test", "Contextual Word Selection", "HARD", 0.8,
          "Choose the most contextually and technically precise term for the blank: 'Because all containers share an underlying kernel, a privilege escalation flaw presents a tangible risk of container _____.'",
          "breakout",
          ["evaporation", "dilution", "secession"],
          "In cloud security, 'container breakout' is the specific technical term for escaping container isolation to compromise the host kernel.",
          passage_title=cloze_p1_title)

    add_q("Cloze Test", "Grammar-Based Blanks", "MEDIUM", 0.4,
          "Select the grammatically correct verb form for the blank: 'Packaging applications alongside their dependencies into immutable container images _____ revolutionized modern deployment workflows.'",
          "has",
          ["have", "having", "are"],
          "The subject is the singular gerund phrase 'Packaging applications...', which takes the singular auxiliary 'has'.",
          passage_title=cloze_p1_title)

    # =========================================================================
    # SECTION 7: PARAGRAPH AND TEXT COMPLETION (4 Topics)
    # =========================================================================

    # 1. Paragraph Completion
    add_q("Paragraph and Text Completion", "Paragraph Completion", "MEDIUM", 0.3,
          "Choose the sentence that unifies the paragraph:\n'The principle of least privilege dictates that users, processes, and programs should possess only the minimum access rights necessary to perform their legitimate functions. In practice, however, developers often request expansive administrative credentials during active development to circumvent permission barriers. When these elevated permissions are mistakenly deployed to production environments, _____.'",
          "the attack surface of the entire organization expands catastrophically, leaving infrastructure vulnerable to lateral movement.",
          ["the system automatically revokes all database passwords and burns the storage drives.",
           "server CPU clock frequencies decrease by fifty percent across all clusters.",
           "users immediately lose the ability to browse the public corporate website."],
          "Overly permissive production credentials expand the attack surface and facilitate malicious lateral privilege escalation.")

    # 2. Missing Sentence Identification
    add_q("Paragraph and Text Completion", "Missing Sentence Identification", "HARD", 0.9,
          "Identify the essential missing transition in the following argument:\n'Premise 1: Modern neural networks require millions of labeled examples to achieve high generalization accuracy.\nPremise 2: Annotating medical and legal datasets requires thousands of hours of scarce, highly compensated human expert labor.\n[Missing Transition]\nConclusion: Therefore, semi-supervised and synthetic data generation techniques are becoming indispensable in high-stakes domains.'",
          "However, relying exclusively on manual expert annotation is financially prohibitive and operationally unscalable.",
          ["Furthermore, deep learning models are fundamentally incapable of recognizing human language.",
           "In contrast, quantum computing has made labeled data entirely obsolete.",
           "Consequently, all medical institutions have prohibited the use of computer vision algorithms."],
          "The missing transition connects the high labor costs in Premise 2 to the conclusion that synthetic/semi-supervised methods are essential.")

    # 3. Sentence Insertion
    add_q("Paragraph and Text Completion", "Sentence Insertion", "HARD", 0.8,
          "Where should the target sentence be inserted in the paragraph below?\nTarget sentence: '[This catastrophic feedback loop is known in site reliability engineering as a retry storm.]'\n\n[1] When a downstream authentication microservice experiences transient latency, client applications automatically initiate immediate retries. [2] If thousands of clients simultaneously resubmit failed requests, the incoming request volume multiplies exponentially. [3] The already struggling authentication service becomes completely overwhelmed and ceases responding altogether. [4] Implementing exponential backoff with randomized jitter effectively mitigates this vulnerability.",
          "After sentence [3]",
          ["After sentence [1]", "After sentence [2]", "After sentence [4]"],
          "The target sentence defines 'This catastrophic feedback loop', which refers directly to sentence [3] where the multiplied retries overwhelm the service, right before sentence [4] introduces the backoff mitigation.")

    # 4. Paragraph Coherence (Odd-one-out)
    add_q("Paragraph and Text Completion", "Paragraph Coherence", "EASY", -0.5,
          "Identify the sentence that violates thematic coherence in the following paragraph:\n(A) Continuous integration pipelines automate the compilation and unit testing of software changes.\n(B) By triggering tests upon every commit, teams detect regression bugs hours after they are introduced.\n(C) Mechanical keyboards with tactile blue switches provide an audible typing experience favored by many developers.\n(D) Consequently, automated CI pipelines significantly shorten the overall development feedback cycle.",
          "(C) Mechanical keyboards with tactile blue switches provide an audible typing experience favored by many developers.",
          ["(A) Continuous integration pipelines automate the compilation and unit testing of software changes.",
           "(B) By triggering tests upon every commit, teams detect regression bugs hours after they are introduced.",
           "(D) Consequently, automated CI pipelines significantly shorten the overall development feedback cycle."],
          "Sentences A, B, and D discuss the technical utility of Continuous Integration pipelines. Sentence C is an irrelevant remark about hardware peripherals.")

    # =========================================================================
    # SECTION 8: WRITTEN COMMUNICATION (5 Topics)
    # =========================================================================

    # 1. Email Writing
    add_q("Written Communication", "Email Writing", "EASY", -0.6,
          "Select the most professional, concise, and action-oriented subject line for an email reporting a production outage resolution to corporate stakeholders:",
          "[Resolved] Incident #4829: Core Checkout Gateway Latency Restored to Normal",
          ["Hey guys, the server is working again finally!",
           "URGENT DISASTER UPDATE - PLEASE READ IMMEDIATELY!!",
           "Notes on why the checkout server went down earlier today"],
          "Professional incident communication requires a clear tag ([Resolved]), incident identifier (#4829), specific service affected, and status summary.")

    add_q("Written Communication", "Email Writing", "MEDIUM", 0.2,
          "In professional corporate correspondence, which closing sentence best articulates a firm call to action while maintaining respectful executive tone?",
          "Please review the attached architectural blueprint and share your approval by Thursday at 5:00 PM EST.",
          ["Hurry up and look at the attached file whenever you have a second.",
           "If you don't approve this blueprint right now, the sprint will fail.",
           "I expect you will probably read the attachment eventually."],
          "Professional requests specify the asset ('attached architectural blueprint'), the requested action ('share your approval'), and a specific reasonable deadline.")

    # 2. Sentence Rewriting
    add_q("Written Communication", "Sentence Rewriting", "MEDIUM", 0.3,
          "Rewrite the verbose, passive sentence into concise, direct active voice:\n'A comprehensive security assessment of the newly developed authentication microservice was carried out by the third-party cybersecurity auditing firm.'",
          "A third-party cybersecurity firm audited the new authentication microservice.",
          ["The authentication microservice underwent an audit performed by a third-party cybersecurity firm.",
           "Carried out by a third-party firm was a comprehensive assessment of the authentication microservice.",
           "An audit was completed by an auditing firm regarding the microservice."],
          "The revision replaces the passive noun-heavy construction ('was carried out by') with a strong active verb ('audited') and concise phrasing.")

    add_q("Written Communication", "Sentence Rewriting", "HARD", 0.7,
          "Rewrite the cluttered sentence to eliminate redundant corporate jargon:\n'At this present point in time, it is imperative that we utilize all available bandwidth to interface with key stakeholders regarding synergy realization.'",
          "We must now collaborate closely with key stakeholders to achieve our project goals.",
          ["At the present juncture of temporal bandwidth, we must synergize with stakeholders.",
           "It is imperative at this time to interface with our bandwidth stakeholders.",
           "We should utilize bandwidth for stakeholder interface and synergy realization."],
          "Replaces inflated clichés ('at this present point in time', 'utilize all available bandwidth', 'interface with', 'synergy realization') with clean plain English.")

    # 3. Formal and Informal Communication
    add_q("Written Communication", "Formal and Informal Communication", "EASY", -0.7,
          "Identify the statement appropriate for an official enterprise incident post-mortem report destined for client executives:",
          "The primary database cluster experienced a sixty-second failover latency due to lock contention during index rebalancing.",
          ["The database totally choked and blew up because the locks were going crazy.",
           "Our servers had a bad day yesterday and we kinda messed up the index thing.",
           "Something went wrong with the machines, but we got it back up pretty fast."],
          "Enterprise post-mortems demand objective, precise technical terminology without colloquialisms, emotional hyperbole, or vague descriptions.")

    add_q("Written Communication", "Formal and Informal Communication", "MEDIUM", 0.1,
          "When communicating with a prospective employer following a campus interview, which greeting demonstrates standard professional etiquette?",
          "Dear Mr. Sharma, / Dear Ms. Patel,",
          ["Hey there Rajesh,", "What's up Hiring Team,", "To Whomsoever It May Concern (Casual),"],
          "Formal professional correspondence opens with 'Dear [Title] [Surname],' until the counterparty explicitly invites informal first-name correspondence.")

    # 4. Grammar and Clarity in Writing
    add_q("Written Communication", "Grammar and Clarity in Writing", "HARD", 0.8,
          "Identify the sentence that suffers from syntactic ambiguity (misplaced modifier):",
          "The engineering director discussed the performance bottleneck that crashed the cluster in her office.",
          ["In her office, the engineering director discussed the performance bottleneck that crashed the cluster.",
           "The engineering director discussed in her office the bottleneck that crashed the cluster.",
           "The performance bottleneck that crashed the cluster was discussed by the director."],
          "Syntactic ambiguity: 'crashed the cluster in her office' makes it sound like the cluster crashed inside her office rather than the discussion taking place there.")

    add_q("Written Communication", "Grammar and Clarity in Writing", "EASY", -0.5,
          "Which sentence correctly eliminates wordy nominalizations to improve technical clarity?",
          "The team analyzed the database logs to determine the root cause of the deadlock.",
          ["The team conducted an analysis of the database logs for the determination of the root cause.",
           "The team was involved in the performance of an analysis concerning the database logs.",
           "An analytical examination of the logs was made by the team."],
          "Replacing buried nominalizations ('conducted an analysis', 'for the determination of') with strong verbs ('analyzed', 'to determine') maximizes clarity and conciseness.")

    # 5. Short Paragraph Writing (Rubric & Structure)
    add_q("Written Communication", "Short Paragraph Writing", "MEDIUM", 0.4,
          "What is the optimal structural organization for an analytical paragraph in professional technical writing?",
          "Topic sentence (claim) -> Supporting technical evidence/data -> Analysis/implication -> Concluding synthesis",
          ["Supporting data -> Casual anecdote -> Topic sentence -> Rhetorical question",
           "Unsubstantiated opinion -> Apology for length -> Bulleted list of unrelated observations",
           "Vague assertion -> Passive description -> Emotional reaction without data"],
          "Standard academic and professional paragraph architecture follows Claim (Topic sentence), Evidence (Data), Analysis (Explanation), and Synthesis (Conclusion).")

    add_q("Written Communication", "Short Paragraph Writing", "HARD", 0.9,
          "When evaluating short written communication responses in technical placements, what are the core evaluative criteria in an analytical writing rubric?",
          "Clarity of Thesis, Coherence of Argument, Precision of Diction, Grammatical Correctness, and Audience Awareness",
          ["Total Word Count, Font Size, Colorful Formatting, and Emotional Intensity",
           "Number of Complex Jargon Terms, Passive Voice Frequency, and Sentence Length",
           "Rapidity of Typing, Use of Exclamation Marks, and Informal Slang"],
          "Professional writing rubrics evaluate clarity of purpose, logical coherence, vocabulary precision, syntactic accuracy, and appropriateness for the intended audience.")

    print("Sections 6, 7, and 8 compiled successfully.")

    # Write output to verbal_complete_bank.json
    output_path = os.path.join(os.path.dirname(__file__), "verbal_complete_bank.json")
    data = {
        "sections": SECTIONS,
        "topic_descriptions": TOPIC_DESCRIPTIONS,
        "passages": passages,
        "questions": bank
    }
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    print(f"✅ Generated {len(bank)} Verbal Ability questions across {len(passages)} passages into {output_path}")

if __name__ == "__main__":
    build_questions()
