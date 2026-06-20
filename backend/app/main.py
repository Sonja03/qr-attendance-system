from fastapi import FastAPI

app = FastAPI(title="Sistem evidencije prisustva")


@app.get("/health")
async def health_check():
    return {"status": "ok"}
