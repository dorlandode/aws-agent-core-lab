def top_three(scores):
    """Return the three highest scores, best first."""
    return sorted(scores, reverse=True)[:3]
