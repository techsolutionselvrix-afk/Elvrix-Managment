import logging
from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from .config import get_settings
from .errors import ApiError
from .routers import attendance, directory, me, members, payments, system, work
from .supabase import Supabase

logging.basicConfig(level=logging.INFO)


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    async with httpx.AsyncClient(timeout=httpx.Timeout(30, connect=10)) as http:
        app.state.supabase = Supabase(http, settings)
        yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title="Elvrix Management API",
        version="1.0.0",
        description="Attendance, work updates, ideas and payments for Elvrix TechSolutions.",
        lifespan=lifespan,
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
        allow_headers=["Authorization", "Content-Type"],
        expose_headers=["Content-Disposition"],
        max_age=600,
    )

    @app.exception_handler(ApiError)
    async def api_error(_: Request, exc: ApiError) -> JSONResponse:
        return JSONResponse(exc.body(), status_code=exc.status)

    @app.exception_handler(RequestValidationError)
    async def invalid(_: Request, exc: RequestValidationError) -> JSONResponse:
        errors = exc.errors()
        first = errors[0] if errors else {}
        text = str(first.get("msg", "Check the details and try again."))
        if text.startswith("Value error, "):
            text = text[len("Value error, ") :]
        else:
            field = next((str(p) for p in reversed(first.get("loc", ())) if isinstance(p, str)), "")
            if field and field not in ("body", "query", "path"):
                text = f"{field.replace('_', ' ').capitalize()}: {text}"
        fields = sorted({str(e["loc"][-1]) for e in errors if e.get("loc")})
        body = ApiError("INVALID_INPUT", 422, text).body()
        body["error"]["fields"] = fields
        return JSONResponse(body, status_code=422)

    @app.exception_handler(StarletteHTTPException)
    async def http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = {404: "NOT_FOUND", 405: "NOT_FOUND", 401: "SESSION_REQUIRED"}.get(
            exc.status_code, "UPSTREAM_ERROR"
        )
        return JSONResponse(ApiError(code, exc.status_code).body(), status_code=exc.status_code)

    for module in (system, me, directory, members, attendance, work, payments):
        app.include_router(module.router)
    return app


app = create_app()
