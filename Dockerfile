FROM python:3.11-slim

WORKDIR /app

COPY launcher.py .
COPY apps ./apps

ENV PYTHONUNBUFFERED=1
ENV PYTHONUTF8=1
ENV PORT=8080
EXPOSE 8080

CMD ["python", "launcher.py"]
