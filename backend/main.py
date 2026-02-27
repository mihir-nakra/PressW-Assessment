import json

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from langchain_core.messages import HumanMessage, AIMessage
from sse_starlette.sse import EventSourceResponse

from models.schemas import ChatRequest
from graphs.cooking_graph import build_graph
from tools.cookware import AVAILABLE_COOKWARE

load_dotenv()

app = FastAPI(title="Cooking Q&A API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

graph = build_graph()


@app.get("/api/health")
async def health():
    return {"status": "ok"}


@app.get("/api/cookware")
async def get_cookware():
    return {"cookware": AVAILABLE_COOKWARE}


@app.post("/api/chat")
async def chat(request: ChatRequest):
    messages = []
    for msg in request.conversation_history:
        if msg.role == "user":
            messages.append(HumanMessage(content=msg.content))
        else:
            messages.append(AIMessage(content=msg.content))
    messages.append(HumanMessage(content=request.message))

    async def event_generator():
        try:
            final_message = None
            async for event in graph.astream_events(
                {
                    "messages": messages,
                    "search_enabled": request.search_enabled,
                },
                version="v2",
            ):
                kind = event["event"]
                node = event.get("metadata", {}).get("langgraph_node", "")
                if kind == "on_chat_model_stream" and node == "respond":
                    chunk = event["data"]["chunk"]
                    if chunk.content:
                        yield {
                            "event": "token",
                            "data": json.dumps({"token": chunk.content}),
                        }
                elif kind == "on_chain_end" and event.get("name") == "check_cookware":
                    result = event["data"].get("output", {}).get("cookware_result", {})
                    if result.get("exact_match") or result.get("substitutable") or result.get("missing"):
                        yield {
                            "event": "cookware",
                            "data": json.dumps(result),
                        }
                elif kind == "on_chain_end" and event.get("name") == "search_web":
                    output = event["data"].get("output", {})
                    search_results = output.get("search_results", [])
                    search_query = output.get("search_query", "")
                    if search_results:
                        yield {
                            "event": "tool_call",
                            "data": json.dumps({
                                "tool": "tavily_search",
                                "query": search_query,
                                "result_count": len(search_results),
                            }),
                        }
                        references = []
                        for r in search_results:
                            url = r.get("url", "")
                            title = r.get("title", url)
                            if url:
                                references.append({"url": url, "title": title})
                        if references:
                            yield {
                                "event": "references",
                                "data": json.dumps({"references": references}),
                            }
                elif kind == "on_chain_end" and event.get("name") == "refuse":
                    msgs = event["data"].get("output", {}).get("messages", [])
                    if msgs:
                        final_message = msgs[-1].content
            if final_message:
                yield {
                    "event": "token",
                    "data": json.dumps({"token": final_message}),
                }
            yield {"event": "done", "data": json.dumps({})}
        except Exception as e:
            yield {
                "event": "error",
                "data": json.dumps({"error": str(e)}),
            }

    return EventSourceResponse(event_generator())
