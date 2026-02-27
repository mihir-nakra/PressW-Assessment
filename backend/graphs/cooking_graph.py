from typing import Annotated
from typing_extensions import TypedDict

from langchain_anthropic import ChatAnthropic
from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langgraph.graph import StateGraph, START, END
from langgraph.graph.message import add_messages

SYSTEM_PROMPT = """You are a helpful cooking and recipe assistant. You help users with:
- Finding and suggesting recipes
- Cooking techniques and tips
- Ingredient substitutions
- Meal planning
- Kitchen equipment advice

Be concise, friendly, and practical in your responses. When sharing recipes,
include clear ingredient lists and step-by-step instructions."""


class AgentState(TypedDict):
    messages: Annotated[list, add_messages]


def build_graph():
    llm = ChatAnthropic(model="claude-sonnet-4-20250514", streaming=True)

    async def respond(state: AgentState):
        messages = [SystemMessage(content=SYSTEM_PROMPT)] + state["messages"]
        response = await llm.ainvoke(messages)
        return {"messages": [response]}

    graph = StateGraph(AgentState)
    graph.add_node("respond", respond)
    graph.add_edge(START, "respond")
    graph.add_edge("respond", END)

    return graph.compile()
