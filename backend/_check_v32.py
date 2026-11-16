import os, sys, django
sys.path.insert(0, os.path.dirname(__file__))
os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
django.setup()
from apps.bins.models import Bin
print("Total bins in DB:", Bin.objects.count())
b = Bin.objects.filter(bin_id="V32-001").first()
if b:
    print(f"V32-001 intact: lat={b.latitude}, lon={b.longitude}, "
          f"ward={b.ward!r}, is_active={b.is_active}")
else:
    print("V32-001: not found")
