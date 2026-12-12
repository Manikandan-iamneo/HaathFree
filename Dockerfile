# HaathFree: the Node app (zero npm dependencies) plus, for Gemini Live mode,
# the rider agent on Google's Agent Development Kit (agent/server.py, Python).
# Without GOOGLE_CLOUD_PROJECT the agent is not started and the app runs keyless.
FROM python:3.13-slim
RUN apt-get update && apt-get install -y --no-install-recommends libstdc++6 && rm -rf /var/lib/apt/lists/*
COPY --from=node:22-slim /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY agent/requirements.txt ./agent/
RUN pip install --no-cache-dir -r agent/requirements.txt
ENV NODE_ENV=production PORT=3000 DATA_DIR=/app/data GEMINI_ENGINE=adk ADK_PYTHON=python3 PYTHONUNBUFFERED=1
COPY package.json ./
COPY server ./server
COPY public ./public
COPY agent/server.py ./agent/
RUN useradd --create-home app && mkdir -p /app/data && chown -R app:app /app
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://localhost:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server/index.js"]
