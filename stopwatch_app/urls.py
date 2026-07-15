from django.urls import path
from . import views

urlpatterns = [
    path('', views.index, name='index'),
    path('api/sessions/', views.api_sessions, name='api_sessions'),
    path('api/sessions/<int:pk>/', views.api_session_detail, name='api_session_detail'),
]
