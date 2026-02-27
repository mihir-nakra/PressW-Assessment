import json

from langchain_anthropic import ChatAnthropic
from langchain_core.messages import HumanMessage, SystemMessage

from prompts.prompts import get_prompt

AVAILABLE_COOKWARE = [
    "Spatula",
    "Frying Pan",
    "Little Pot",
    "Stovetop",
    "Whisk",
    "Knife",
    "Ladle",
    "Spoon",
]


async def validate_cookware(user_message: str, llm: ChatAnthropic) -> dict:
    prompt = get_prompt("cookware_validation").format(
        available_cookware=", ".join(AVAILABLE_COOKWARE)
    )
    response = await llm.ainvoke(
        [
            SystemMessage(content=prompt),
            HumanMessage(content=user_message),
        ]
    )
    try:
        return json.loads(response.content)
    except (json.JSONDecodeError, TypeError):
        return {"exact_match": [], "substitutable": [], "missing": []}
