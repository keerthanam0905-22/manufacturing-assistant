from django.urls import path
from .views import (
    login_view,
    me_view,
    logout_view,
    list_users_view,
    update_user_role_view,
)

urlpatterns = [
    path('auth/login/', login_view, name='login'),
    path('auth/me/', me_view, name='auth-me'),
    path('auth/logout/', logout_view, name='auth-logout'),
    path('users/', list_users_view, name='users-list'),
    path('users/<int:user_id>/role/', update_user_role_view, name='user-role-update'),
]