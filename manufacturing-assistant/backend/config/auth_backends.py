from rest_framework.authentication import TokenAuthentication
from rest_framework import exceptions


class BearerOrTokenAuthentication(TokenAuthentication):
    """
    Accepts both 'Token <token>' and 'Bearer <token>' in Authorization header.
    Ensures compatibility with all frontend clients.
    """
    def authenticate(self, request):
        auth_header = request.headers.get('Authorization', '')
        if not auth_header:
            return None
        parts = auth_header.split()
        if len(parts) == 2 and parts[0].lower() in ['token', 'bearer']:
            return self.authenticate_credentials(parts[1])
        return super().authenticate(request)
