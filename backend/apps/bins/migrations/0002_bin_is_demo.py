from django.db import migrations, models


class Migration(migrations.Migration):
    """
    Add is_demo boolean field to the Bin model.

    default=False means every existing bin row automatically receives
    is_demo=False — no data migration required. The field is intentionally
    not exposed as a writable API field (read_only_fields in serializers)
    so ordinary API callers cannot change a real bin into a demo bin.
    """

    dependencies = [
        ("bins", "0001_initial"),
    ]

    operations = [
        migrations.AddField(
            model_name="bin",
            name="is_demo",
            field=models.BooleanField(default=False),
        ),
    ]
