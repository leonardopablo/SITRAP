import os
import subprocess
from pathlib import Path

import pytest
from django.utils import timezone

from apps.accounts.models import User
from apps.catalog.models import AnimalStay, CenterProduct
from apps.cuyes.models import Occupation
from apps.sync.commands import dispatch
from tests.test_access import assign
from tests.test_cuyes import farm, item, send  # noqa: F401
from tests.test_milking_confirm import complete_command, confirm_command


@pytest.mark.skipif(os.environ.get("SITRAP_BROWSER_TESTS") != "1", reason="Requires Playwright")
@pytest.mark.django_db(transaction=True)
def test_direction_real_browser(live_server, farm):  # noqa: F811
    director = User.objects.create_user(username="direccion-prueba", password="Director-test-2026!")
    assign(director, "DIRECTOR")
    send(farm["worker"], "OPEN", pen_id=str(farm["p1"].id), lot={"provenance": "Prueba"},
         items=[item(category="MACHO", quantity=2), item(category="HEMBRA", quantity=7)])
    occupation = Occupation.objects.get(pen=farm["p1"])
    send(farm["worker"], "BIRTH", occupation_id=str(occupation.id), live=1, stillborn=0)
    producer = User.objects.create_user(username="produccion-prueba")
    command = complete_command(producer)
    payload = command["payload"]
    center = farm["can"]
    today = timezone.localdate()
    CenterProduct.objects.filter(center_id=payload["center_id"]).update(center=center)
    AnimalStay.objects.filter(center_id=payload["center_id"]).update(center=center, starts_on=today)
    assign(producer, "PRODUCCION", center)
    payload.update(center_id=str(center.id), date=today.isoformat())
    command["occurred_at"] = timezone.now().isoformat()
    dispatch(producer, command, fixed_type="MILKING_CREATE")
    dispatch(producer, confirm_command(command), fixed_type="MILKING_CONFIRM")
    result = subprocess.run(
        ["npm.cmd" if os.name == "nt" else "npm", "exec", "playwright", "test", "--",
         "--config", "playwright.direction.config.ts"],
        cwd=Path(__file__).resolve().parent.parent / "frontend",
        env={**os.environ, "SITRAP_TEST_API": live_server.url, "SITRAP_DIRECTION_CENTER": str(farm["can"].id)},
        capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120,
    )
    assert result.returncode == 0, result.stdout + result.stderr
