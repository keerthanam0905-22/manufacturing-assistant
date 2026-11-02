# manufacturing-assistant
AI-powered manufacturing assistant using structure-aware RAG for machine manual understanding and technical question answering.

Terminal 1 
# Qdrant must already be installed/running as a service or Docker
# If using Docker:
docker run -p 6333:6333 qdrant/qdrant

# If already installed as a service, just verify it's running:
Invoke-WebRequest http://localhost:6333/collections -UseBasicParsing


terminal 2:
# Start Ollama (if not already running as a background service)
ollama serve

# Verify gemma:2b is loaded:
ollama list


terminal 3:
cd "e:\MRIT\hackathon - Copy\manufacturing-assistant"
.venv\Scripts\python.exe backend/manage.py runserver 8000


terminal 4:
cd "e:\MRIT\hackathon - Copy\manufacturing-assistant\frontend"
python serve.py 3000
