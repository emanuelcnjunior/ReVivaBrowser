FROM python:3.13-alpine
RUN mkdir -p /site
COPY index.html /site/index.html
COPY verificar.py /verificar.py
RUN chmod 0555 /site && chmod 0444 /site/index.html /verificar.py
USER 65534:65534
RUN python -B -c "from pathlib import Path; Path('/verificar.py').read_bytes(); Path('/site/index.html').read_bytes()"
CMD ["python", "-u", "-B", "-m", "http.server", "8000", "--bind", "0.0.0.0", "--directory", "/site"]
