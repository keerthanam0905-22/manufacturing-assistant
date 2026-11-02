
from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.authtoken.models import Token

from .serializers import LoginSerializer

User = get_user_model()


@api_view(['POST'])
@permission_classes([AllowAny])
def login_view(request):

    serializer = LoginSerializer(data=request.data)

    if not serializer.is_valid():
        return Response(
            serializer.errors,
            status=status.HTTP_400_BAD_REQUEST
        )

    email = serializer.validated_data['email']
    password = serializer.validated_data['password']
    requested_role = serializer.validated_data['requested_role']

    user = User.objects.filter(email=email).first()

    if user is None or not user.check_password(password):
        return Response(
            {'error': 'Invalid email or password'},
            status=status.HTTP_401_UNAUTHORIZED
        )

    print("Database role:", user.role)
    print("Requested role:", requested_role)

    if user.role.strip().lower() != requested_role.strip().lower():
        return Response(
            {'error': 'Selected role does not match your account role'},
            status=status.HTTP_403_FORBIDDEN
        )

    if not user.is_active:
        return Response(
            {'error': 'Your account is inactive'},
            status=status.HTTP_403_FORBIDDEN
        )

    token, created = Token.objects.get_or_create(user=user)

    return Response({
        'message': 'Login successful',
        'token': token.key,
        'role': user.role,
        'user': {
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'first_name': user.first_name,
            'last_name': user.last_name,
        }
    }, status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([AllowAny])
def me_view(request):
    """
    Return current authenticated user profile.
    """
    if not request.user.is_authenticated:
        return Response({'error': 'Authentication required'}, status=status.HTTP_401_UNAUTHORIZED)

    user = request.user
    return Response({
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'role': getattr(user, 'role', 'engineer'),
        'first_name': user.first_name,
        'last_name': user.last_name,
        'is_active': user.is_active,
    }, status=status.HTTP_200_OK)


@api_view(['POST'])
@permission_classes([AllowAny])
def logout_view(request):
    """
    Log out user by removing token.
    """
    if request.user.is_authenticated:
        Token.objects.filter(user=request.user).delete()
    return Response({'message': 'Logged out successfully'}, status=status.HTTP_200_OK)


@api_view(['GET'])
def list_users_view(request):
    """
    Admin-only user listing endpoint.
    """
    if not request.user.is_authenticated or getattr(request.user, 'role', '') != 'admin':
        return Response({'error': 'Administrator access required.'}, status=status.HTTP_403_FORBIDDEN)

    users = User.objects.all().order_by('id')
    user_list = [
        {
            'id': u.id,
            'username': u.username,
            'email': u.email,
            'role': u.role,
            'is_active': u.is_active,
            'date_joined': u.date_joined.isoformat() if u.date_joined else None,
        }
        for u in users
    ]
    return Response(user_list, status=status.HTTP_200_OK)


@api_view(['PATCH', 'PUT'])
def update_user_role_view(request, user_id):
    """
    Admin-only endpoint to update user role.
    """
    if not request.user.is_authenticated or getattr(request.user, 'role', '') != 'admin':
        return Response({'error': 'Administrator access required.'}, status=status.HTTP_403_FORBIDDEN)

    user = User.objects.filter(id=user_id).first()
    if not user:
        return Response({'error': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)

    new_role = request.data.get('role', '').strip().lower()
    if new_role not in ['admin', 'engineer', 'supervisor']:
        return Response({'error': f"Invalid role '{new_role}'. Must be admin, engineer, or supervisor."}, status=status.HTTP_400_BAD_REQUEST)

    user.role = new_role
    user.save(update_fields=['role'])
    return Response({
        'message': f"User role updated to {new_role}.",
        'user': {
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'role': user.role,
        }
    }, status=status.HTTP_200_OK)

