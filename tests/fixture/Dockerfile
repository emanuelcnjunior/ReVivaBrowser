FROM python:3.13-alpine
COPY --chmod=0444 index.html /site/index.html
COPY --chmod=0444 verificar.py /verificar.py
USER 65534:65534
CMD ["python", "-u", "-B", "-m", "http.server", "8000", "--bind", "0.0.0.0", "--directory", "/site"]
