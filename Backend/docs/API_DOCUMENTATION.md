# PropNexa – API Documentation

## Base URL

`http://localhost:5000/api`

## 1. User Registration

**Endpoint:** `/auth/register`

**Method:** `POST`

**Description:** Creates a new buyer or property owner account.

### Request Body

```json
{
  "name": "Test User",
  "email": "test@example.com",
  "password": "Test12345",
  "phone": "9876543210",
  "role": "buyer"
}
```

### Required Fields

| Field | Description |
|---|---|
| name | User's full name |
| email | Valid and unique email |
| password | Minimum 8 characters |
| phone | Optional phone number |
| role | buyer or owner |

### Success Response

**Status:** `201 Created`

```json
{
  "success": true,
  "message": "User registered successfully",
  "user": {
    "id": "USER_ID",
    "name": "Test User",
    "email": "test@example.com",
    "phone": "9876543210",
    "role": "buyer",
    "isVerified": false,
    "createdAt": "DATE"
  }
}
```

### Error Responses

| Status | Meaning |
|---|---|
| 400 | Validation failed |
| 409 | Email already registered |
| 500 | Internal server error |

## Security Notes

- Passwords are hashed using bcrypt.
- Password is excluded from the default User query selection.
- Registration does not allow users to create admin accounts.
- Input validation is performed using express-validator.
