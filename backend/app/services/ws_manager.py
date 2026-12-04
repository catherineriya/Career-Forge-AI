"""
WebSocket Connection Manager for Real-Time Trainer Proctoring Monitoring.
Broadcasts structured proctoring session updates, events, and risk scores
strictly to authenticated trainers/admins monitoring a specific assessment.
"""
from __future__ import annotations
from typing import Dict, Set, Any
from fastapi import WebSocket
import logging

logger = logging.getLogger(__name__)


class ProctoringWSManager:
    def __init__(self):
        # assessment_id -> set of active trainer WebSocket connections
        self._rooms: Dict[int, Set[WebSocket]] = {}

    async def connect(self, assessment_id: int, websocket: WebSocket) -> None:
        await websocket.accept()
        if assessment_id not in self._rooms:
            self._rooms[assessment_id] = set()
        self._rooms[assessment_id].add(websocket)
        logger.info("Trainer WS connected for assessment_id=%s (total=%s)", assessment_id, len(self._rooms[assessment_id]))

    def disconnect(self, assessment_id: int, websocket: WebSocket) -> None:
        room = self._rooms.get(assessment_id)
        if room and websocket in room:
            room.discard(websocket)
            if not room:
                self._rooms.pop(assessment_id, None)
        logger.info("Trainer WS disconnected for assessment_id=%s", assessment_id)

    async def broadcast_to_assessment(self, assessment_id: int, payload: Dict[str, Any]) -> None:
        room = self._rooms.get(assessment_id)
        if not room:
            return
        dead: list[WebSocket] = []
        for ws in list(room):
            try:
                await ws.send_json(payload)
            except Exception:
                dead.append(ws)
        for ws in dead:
            self.disconnect(assessment_id, ws)


ws_manager = ProctoringWSManager()
