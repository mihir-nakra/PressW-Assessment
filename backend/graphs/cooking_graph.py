from typing import Annotated, Literal

from langchain_anthropic import ChatAnthropic
from langchain_core.messages import AIMessage, SystemMessage
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from typing_extensions import TypedDict

from prompts.prompts import get_prompt
from tools.cookware import validate_cookware
from tools.tavily_search import search_web


class AgentState(TypedDict):
    messages: Annotated[list, add_messages]
    query_type: str
    cookware_result: dict
    search_enabled: bool
    needs_search: bool
    search_results: list[dict]
    search_query: str


def build_graph():
    llm = ChatAnthropic(model="claude-sonnet-4-20250514", streaming=True)

    async def classify_query(state: AgentState):
        last_message = state["messages"][-1]
        response = await llm.ainvoke(
            [
                SystemMessage(content=get_prompt("classification")),
                last_message,
            ]
        )
        query_type = "cooking" if "cooking" in response.content.lower() else "other"
        return {"query_type": query_type}

    def route_query(state: AgentState) -> Literal["decide_tools", "refuse"]:
        return "decide_tools" if state["query_type"] == "cooking" else "refuse"

    async def decide_tools(state: AgentState):
        if not state.get("search_enabled", False):
            return {"needs_search": False, "search_query": ""}

        last_message = state["messages"][-1]
        response = await llm.ainvoke(
            [
                SystemMessage(content=get_prompt("tool_decision")),
                last_message,
            ]
        )
        content = response.content.strip()
        if content.lower().startswith("search:"):
            search_query = content.split(":", 1)[1].strip()
            return {"needs_search": True, "search_query": search_query}
        elif "search" in content.lower():
            return {"needs_search": True, "search_query": last_message.content}
        return {"needs_search": False, "search_query": ""}

    def route_tools(state: AgentState) -> Literal["search_web", "check_cookware"]:
        return "search_web" if state.get("needs_search", False) else "check_cookware"

    async def search_web_node(state: AgentState):
        query = state.get("search_query", state["messages"][-1].content)
        results = await search_web(query)
        return {"search_results": results, "search_query": query}

    async def check_cookware(state: AgentState):
        last_message = state["messages"][-1]
        result = await validate_cookware(last_message.content, llm)
        return {"cookware_result": result}

    async def respond(state: AgentState):
        cookware_context = ""
        result = state.get("cookware_result", {})
        exact = result.get("exact_match", [])
        subs = result.get("substitutable", [])
        missing = result.get("missing", [])

        if exact:
            cookware_context += (
                f"\n\nThe user has these required items: {', '.join(exact)}."
            )
        if subs:
            sub_lines = [
                f"- {s['required']} -> use {s['substitute']} ({s['note']})"
                for s in subs
            ]
            cookware_context += (
                "\n\nThe user can substitute these items:\n"
                + "\n".join(sub_lines)
                + "\nMention these substitutions in your response."
            )
        if missing:
            cookware_context += (
                f"\n\nIMPORTANT: The user is missing these items with no substitute: "
                f"{', '.join(missing)}. Warn them about this."
            )

        search_context = ""
        search_results = state.get("search_results", [])
        if search_results:
            search_snippets = []
            for r in search_results:
                url = r.get("url", "")
                content = r.get("content", "")
                search_snippets.append(f"- {content} (source: {url})")
            search_context = (
                "\n\nWeb search results (use these to inform your answer):\n"
                + "\n".join(search_snippets)
            )

        system = get_prompt("system") + cookware_context + search_context
        messages = [SystemMessage(content=system)] + state["messages"]
        response = await llm.ainvoke(messages)
        return {"messages": [response]}

    async def refuse(state: AgentState):
        return {"messages": [AIMessage(content=get_prompt("refusal"))]}

    graph = StateGraph(AgentState)
    graph.add_node("classify_query", classify_query)
    graph.add_node("decide_tools", decide_tools)
    graph.add_node("search_web", search_web_node)
    graph.add_node("check_cookware", check_cookware)
    graph.add_node("respond", respond)
    graph.add_node("refuse", refuse)

    graph.add_edge(START, "classify_query")
    graph.add_conditional_edges("classify_query", route_query)
    graph.add_conditional_edges("decide_tools", route_tools)
    graph.add_edge("search_web", "check_cookware")
    graph.add_edge("check_cookware", "respond")
    graph.add_edge("respond", END)
    graph.add_edge("refuse", END)

    return graph.compile()
