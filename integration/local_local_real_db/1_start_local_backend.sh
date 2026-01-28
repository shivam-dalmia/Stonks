#!/usr/bin/bash

cd backend
python -m uvicorn src.main:app --reload --host localhost --port 8000
cd ..
