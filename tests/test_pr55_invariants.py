from pathlib import Path


def test_pr55_display_menu_groups_toggles() -> None:
    html = Path("web/index.html").read_text(encoding="utf-8")
    assert 'id="btn-display-menu"' in html
    assert 'id="display-popover"' in html
    for btn_id in ('id="btn-mode"', 'id="btn-banners"', 'id="btn-points"'):
        assert btn_id in html
    pop_start = html.index('id="display-popover"')
    pop_end = html.index("</div>", pop_start)
    popover_block = html[pop_start:pop_end]
    assert 'id="btn-mode"' in popover_block
    assert 'id="btn-banners"' in popover_block
    assert 'id="btn-points"' in popover_block
