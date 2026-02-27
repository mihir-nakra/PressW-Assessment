import json
import time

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


def _debug_event(node: str, step: str, detail: dict) -> dict:
    return {
        "event": "debug",
        "data": json.dumps({
            "node": node,
            "step": step,
            "timestamp": time.time(),
            **detail,
        }),
    }


@app.post("/api/chat")
async def chat(request: ChatRequest):
    messages = []
    for msg in request.conversation_history:
        if msg.role == "user":
            messages.append(HumanMessage(content=msg.content))
        else:
            messages.append(AIMessage(content=msg.content))
    messages.append(HumanMessage(content=request.message))

    debug = request.debug

    async def event_generator():
        try:
            final_message = None
            seen_nodes = set()

            async for event in graph.astream_events(
                {
                    "messages": messages,
                    "search_enabled": request.search_enabled,
                },
                version="v2",
            ):
                kind = event["event"]
                node = event.get("metadata", {}).get("langgraph_node", "")

                # Emit debug entry/exit events per node
                if debug and node and kind == "on_chain_start" and node not in seen_nodes:
                    seen_nodes.add(node)
                    yield _debug_event(node, "enter", {"message": f"Entering node: {node}"})

                if kind == "on_chat_model_stream" and node == "respond":
                    chunk = event["data"]["chunk"]
                    if chunk.content:
                        yield {
                            "event": "token",
                            "data": json.dumps({"token": chunk.content}),
                        }

                elif kind == "on_chain_end" and event.get("name") == "classify_query":
                    output = event["data"].get("output", {})
                    query_type = output.get("query_type", "")
                    if debug and query_type:
                        yield _debug_event("classify_query", "decision", {
                            "decision": f"Query classified as: {query_type}",
                            "output": {"query_type": query_type},
                        })

                elif kind == "on_chain_end" and event.get("name") == "decide_tools":
                    output = event["data"].get("output", {})
                    needs_search = output.get("needs_search", False)
                    search_query = output.get("search_query", "")
                    if debug:
                        yield _debug_event("decide_tools", "decision", {
                            "decision": f"Search needed: {needs_search}" + (f" (query: {search_query})" if search_query else ""),
                            "output": {"needs_search": needs_search, "search_query": search_query},
                        })

                elif kind == "on_chain_end" and event.get("name") == "check_cookware":
                    result = event["data"].get("output", {}).get("cookware_result", {})
                    if debug:
                        yield _debug_event("check_cookware", "result", {
                            "decision": f"Found {len(result.get('exact_match', []))} exact, {len(result.get('substitutable', []))} substitutable, {len(result.get('missing', []))} missing",
                            "output": result,
                        })
                    if result.get("exact_match") or result.get("substitutable") or result.get("missing"):
                        yield {
                            "event": "cookware",
                            "data": json.dumps(result),
                        }

                elif kind == "on_chain_end" and event.get("name") == "search_web":
                    output = event["data"].get("output", {})
                    search_results = output.get("search_results", [])
                    search_query = output.get("search_query", "")
                    if debug:
                        yield _debug_event("search_web", "result", {
                            "decision": f"Found {len(search_results)} results for: {search_query}",
                            "output": {"result_count": len(search_results), "query": search_query},
                        })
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
                    if debug:
                        yield _debug_event("refuse", "result", {
                            "decision": "Query refused — not cooking related",
                        })
                    if msgs:
                        final_message = msgs[-1].content

                elif kind == "on_chain_end" and event.get("name") == "respond":
                    if debug:
                        yield _debug_event("respond", "complete", {
                            "decision": "Response generation complete",
                        })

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
