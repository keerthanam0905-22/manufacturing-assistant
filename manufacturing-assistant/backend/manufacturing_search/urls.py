from django.urls import path
from . import views

urlpatterns = [
    # 1. AI RAG Query & Search
    path('ai/query/', views.ai_query_view, name='ai-query'),
    path('search/', views.manufacturing_search, name='manufacturing-search'),

    # 2. Machines Management
    path('machines/', views.machines_list_view, name='machines-list'),
    path('machines/<str:machine_id>/', views.machine_detail_view, name='machine-detail'),

    # 3. Query History
    path('queries/history/', views.queries_history_view, name='queries-history'),
    path('queries/history/clear/', views.clear_query_history_view, name='queries-history-clear'),

    # 4. Admin Overview Stats
    path('admin/stats/overview/', views.admin_stats_overview_view, name='admin-stats-overview'),

    # 5. Manual Management & PDF Ingestion
    path('manuals/', views.manuals_list_view, name='manuals-list'),
    path('manuals/upload/', views.manual_upload_view, name='manual-upload'),
    path('manuals/<int:manual_id>/', views.manual_detail_view, name='manual-detail'),
    path('manuals/<int:manual_id>/status/', views.manual_status_view, name='manual-status'),

    # 6. Activity & AI Pipeline Status
    path('logs/activity/', views.activity_logs_view, name='activity-logs'),
    path('ai/knowledge-base/status/', views.ai_kb_status_view, name='ai-kb-status'),
    path('ai/pipeline/status/', views.ai_pipeline_status_view, name='ai-pipeline-status'),

    # 7. Supervisor Floor Operations
    path('supervisor/machines/', views.supervisor_machines_view, name='supervisor-machines-slash'),
    path('supervisor/machines', views.supervisor_machines_view, name='supervisor-machines'),
    path('supervisor/incidents/', views.supervisor_incidents_view, name='supervisor-incidents-slash'),
    path('supervisor/incidents', views.supervisor_incidents_view, name='supervisor-incidents'),
    path('supervisor/sign-off/', views.supervisor_sign_off_view, name='supervisor-sign-off-slash'),
    path('supervisor/sign-off', views.supervisor_sign_off_view, name='supervisor-sign-off'),
    path('supervisor/broadcast/', views.supervisor_broadcast_view, name='supervisor-broadcast-slash'),
    path('supervisor/broadcast', views.supervisor_broadcast_view, name='supervisor-broadcast'),
    path('supervisor/handover/', views.supervisor_handover_view, name='supervisor-handover-slash'),
    path('supervisor/handover', views.supervisor_handover_view, name='supervisor-handover'),
    path('rag/reindex/', views.rag_reindex_view, name='rag-reindex-slash'),
    path('rag/reindex', views.rag_reindex_view, name='rag-reindex'),
]