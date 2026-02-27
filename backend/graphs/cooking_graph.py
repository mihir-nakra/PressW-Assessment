from typing import Annotated, Literal
from typing_extensions import TypedDict

from langchain_anthropic import ChatAnthropic
from langchain_core.messages import AIMessage, SystemMessage
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages

from prompts.prompts import get_prompt
from tools.cookware import validate_cookware


class AgentState(TypedDict):
    messages: Annotated[list, add_messages]
    query_type: str
    cookware_result: dict


def build_graph():
    llm = ChatAnthropic(model="claude-sonnet-4-20250514", streaming=True)

    async def classify_query(state: AgentState):
        last_message = state["messages"][-1]
        response = await llm.ainvoke([
            SystemMessage(content=get_prompt("classification")),
            last_message,
        ])
        query_type = "cooking" if "cooking" in response.content.lower() else "other"
        return {"query_type": query_type}

    def route_query(state: AgentState) -> Literal["check_cookware", "refuse"]:
        return "check_cookware" if state["query_type"] == "cooking" else "refuse"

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
            cookware_context += f"\n\nThe user has these required items: {', '.join(exact)}."
        if subs:
            sub_lines = [
                f"- {s['required']} -> use {s['substitute']} ({s['note']})"
                for s in subs
            ]
            cookware_context += (
                "\n\nThe user can substitute these items:\n" + "\n".join(sub_lines)
                + "\nMention these substitutions in your response."
            )
        if missing:
            cookware_context += (
                f"\n\nIMPORTANT: The user is missing these items with no substitute: "
                f"{', '.join(missing)}. Warn them about this."
            )

        system = get_prompt("system") + cookware_context
        messages = [SystemMessage(content=system)] + state["messages"]
        response = await llm.ainvoke(messages)
        return {"messages": [response]}

    async def refuse(state: AgentState):
        return {"messages": [AIMessage(content=get_prompt("refusal"))]}

    graph = StateGraph(AgentState)
    graph.add_node("classify_query", classify_query)
    graph.add_node("check_cookware", check_cookware)
    graph.add_node("respond", respond)
    graph.add_node("refuse", refuse)

    graph.add_edge(START, "classify_query")
    graph.add_conditional_edges("classify_query", route_query)
    graph.add_edge("check_cookware", "respond")
    graph.add_edge("respond", END)
    graph.add_edge("refuse", END)

    return graph.compile()
