import json
from django.shortcuts import render
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods
from django.db import transaction
from .models import StopwatchSession, Lap

def index(request):
    """
    Renders the main stopwatch single-page application.
    """
    return render(request, 'stopwatch/index.html')

@require_http_methods(["GET", "POST"])
def api_sessions(request):
    """
    GET: Retrieve list of all stopwatch sessions with their laps.
    POST: Save a new stopwatch session and its associated laps.
    """
    if request.method == "GET":
        sessions = StopwatchSession.objects.prefetch_related('laps').all()
        data = []
        for session in sessions:
            laps_data = [{
                'lap_number': lap.lap_number,
                'lap_time': lap.lap_time,
                'split_time': lap.split_time
            } for lap in session.laps.all()]
            
            data.append({
                'id': session.id,
                'title': session.title,
                'category': session.category,
                'notes': session.notes,
                'total_duration': session.total_duration,
                'created_at': session.created_at.isoformat(),
                'laps': laps_data
            })
        return JsonResponse({'status': 'success', 'sessions': data})

    elif request.method == "POST":
        try:
            body = json.loads(request.body)
            title = body.get('title', 'Unnamed Session').strip() or 'Unnamed Session'
            category = body.get('category', 'General').strip() or 'General'
            notes = body.get('notes', '').strip()
            total_duration = float(body.get('total_duration', 0))
            laps = body.get('laps', [])

            with transaction.atomic():
                session = StopwatchSession.objects.create(
                    title=title,
                    category=category,
                    notes=notes,
                    total_duration=total_duration
                )
                
                lap_objects = []
                for idx, lap in enumerate(laps):
                    lap_objects.append(Lap(
                        session=session,
                        lap_number=lap.get('lap_number', idx + 1),
                        lap_time=float(lap.get('lap_time', 0)),
                        split_time=float(lap.get('split_time', 0))
                    ))
                
                if lap_objects:
                    Lap.objects.bulk_create(lap_objects)

            return JsonResponse({
                'status': 'success',
                'message': 'Session saved successfully!',
                'session_id': session.id
            }, status=201)

        except (ValueError, KeyError, json.JSONDecodeError) as e:
            return JsonResponse({
                'status': 'error',
                'message': f'Invalid request data: {str(e)}'
            }, status=400)

@require_http_methods(["PATCH", "DELETE"])
def api_session_detail(request, pk):
    """
    PATCH: Update an existing stopwatch session's details.
    DELETE: Delete a stopwatch session.
    """
    try:
        session = StopwatchSession.objects.get(pk=pk)
    except StopwatchSession.DoesNotExist:
        return JsonResponse({
            'status': 'error',
            'message': 'Session not found'
        }, status=404)

    if request.method == "DELETE":
        session.delete()
        return JsonResponse({
            'status': 'success',
            'message': 'Session deleted successfully'
        })

    elif request.method == "PATCH":
        try:
            body = json.loads(request.body)
            if 'title' in body:
                session.title = body['title'].strip() or 'Unnamed Session'
            if 'category' in body:
                session.category = body['category'].strip() or 'General'
            if 'notes' in body:
                session.notes = body['notes'].strip()
            
            session.save()
            return JsonResponse({
                'status': 'success',
                'message': 'Session updated successfully',
                'session': {
                    'id': session.id,
                    'title': session.title,
                    'category': session.category,
                    'notes': session.notes
                }
            })
        except json.JSONDecodeError:
            return JsonResponse({
                'status': 'error',
                'message': 'Invalid JSON'
            }, status=400)
