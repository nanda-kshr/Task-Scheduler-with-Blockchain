# Meeting Task Management System with Blockchain

This project implements a decentralized system that automatically transcribes meeting audio, extracts task details using AI, and securely stores task statuses on a blockchain ledger.

![Workflow Diagram](workflow.png)

## Project Structure

- **`bot/`**: A bot that joins meetings, records/receives audio, and uses Speech-to-Text (Whisper with speaker diarization) to generate transcripts with speaker identification.
- **`blockchain-network/`**: Python-based blockchain ledger for recording immutable task records and updates. Reference: [basic-blockchain-workflow](https://github.com/nanda-kshr/basic-blockchain-workflow).
- **`backend/`**: Java Spring Boot application representing the traditional server-side business logic and APIs.
- **`frontend/`**: Next.js React application for viewing and updating meeting tasks.

## System Flow

1. **Transcription**: The meeting bot joins a call, captures audio, and runs Speech-to-Text via Whisper (generating transcript with speaker labels like `Speaker 1`, `Speaker 2`, etc.).
2. **Task Extraction**: The transcript is sent to the Gemini API to extract task details, deadlines, and assignees.
3. **Blockchain Storage**: Extracted tasks are stored as new transactions on the blockchain network.
4. **Data Aggregation**: Frontend displays task information by querying the blockchain and backend APIs.
5. **Status Update**: Users update task statuses via the frontend, committing the state change back to the blockchain/backend.

