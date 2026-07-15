from django.db import models

class StopwatchSession(models.Model):
    title = models.CharField(max_length=200, default='Unnamed Session')
    category = models.CharField(max_length=50, default='General')
    notes = models.TextField(blank=True, default='')
    total_duration = models.FloatField(help_text="Total elapsed time in seconds")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} ({self.category}) - {self.created_at.strftime('%Y-%m-%d %H:%M')}"

class Lap(models.Model):
    session = models.ForeignKey(StopwatchSession, on_delete=models.CASCADE, related_name='laps')
    lap_number = models.IntegerField()
    lap_time = models.FloatField(help_text="Lap duration in seconds")
    split_time = models.FloatField(help_text="Cumulative duration in seconds")

    class Meta:
        ordering = ['lap_number']

    def __str__(self):
        return f"Session {self.session.id} - Lap {self.lap_number}: {self.lap_time}s"
