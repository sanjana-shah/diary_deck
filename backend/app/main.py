from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from psycopg import OperationalError
from .config import get_allowed_origins
from .repository import get_planner, list_planners, list_sizes

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.exception_handler(OperationalError)
async def database_unavailable(request, error):
    # A handled response passes through CORS; credentials never reach the browser.
    return JSONResponse(
        status_code=503,
        content={"detail": "The catalogue database is temporarily unavailable. Please try again."},
        headers={"Retry-After": "5"},
    )

@app.get("/api/health")
def health():
    return {"status": "ok"}

@app.get("/api/planners")
def planners(size_id: int | None = None):
    return list_planners(size_id)


@app.get("/api/planners/{planner_id}")
def planner_detail(planner_id: int):
    planner = get_planner(planner_id)
    if planner is None:
        raise HTTPException(status_code=404, detail="Planner not found")
    return planner

@app.get("/api/sizes")
def sizes():
    return list_sizes() 
