from langchain_tavily import TavilySearch

_search_tool = None


def _get_search_tool():
    global _search_tool
    if _search_tool is None:
        _search_tool = TavilySearch(max_results=3)
    return _search_tool


async def search_web(query: str) -> list[dict]:
    """Search the web using Tavily and return results."""
    tool = _get_search_tool()
    response = await tool.ainvoke({"query": query})
    # TavilySearch returns {"query": ..., "results": [...], ...}
    if isinstance(response, dict):
        return response.get("results", [])
    return []
