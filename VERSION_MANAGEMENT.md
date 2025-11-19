# Version Management System

This application includes an automated version management system that tracks version numbers and auto-increments them on deployment.

## Features

- ✅ **Automatic version increment** by 0.01 on each deployment
- ✅ **Precise floating-point arithmetic** to avoid JavaScript precision issues
- ✅ **Security protection** with RELEASER_TOKEN environment variable
- ✅ **Memory caching** for optimized performance
- ✅ **Build number tracking** for deployment history
- ✅ **ETag support** for efficient client-side caching

## API Endpoints

### GET `/api/version`
Returns current version information with caching optimization.

**Response:**
```json
{
  "version": "1.02",
  "lastUpdated": "2025-01-13T10:30:00.000Z",
  "buildNumber": 3,
  "description": "Auto-increment from 1.01 to 1.02"
}
```

**Features:**
- 5-minute memory cache for performance
- ETag headers for client-side caching
- Async file operations for better concurrency

### POST `/api/version/bump`
Protected endpoint for auto-incrementing version numbers.

**Security:** Requires `RELEASER_TOKEN` environment variable.

**Request:**
```bash
# Using Authorization header
curl -X POST https://your-app.repl.co/api/version/bump \
  -H "Authorization: Bearer YOUR_RELEASER_TOKEN"

# Using request body
curl -X POST https://your-app.repl.co/api/version/bump \
  -H "Content-Type: application/json" \
  -d '{"token": "YOUR_RELEASER_TOKEN"}'
```

**Response:**
```json
{
  "success": true,
  "previousVersion": "1.01",
  "newVersion": "1.02",
  "buildNumber": 3,
  "message": "Version successfully bumped to 1.02"
}
```

## Setup Instructions

### 1. Configure Environment Variable

Add the `RELEASER_TOKEN` to your Repl's environment variables:

1. In your Repl, click on the "Secrets" tab (lock icon)
2. Click "New Secret"
3. Key: `RELEASER_TOKEN`
4. Value: Generate a secure random token (e.g., use `openssl rand -hex 32`)
5. Click "Add new secret"

### 2. Integration with Replit Deployments

For automatic version bumping on each deployment, you have several options:

#### Option A: Replit Deploy Hook (Recommended)

If your Repl has deployment configured, you can use Replit's deployment hooks:

1. Create a deployment script in your project root:
```bash
# deploy-hook.sh
#!/bin/bash
echo "🚀 Starting deployment..."

# Bump version before deployment
curl -X POST "https://$(printenv REPL_SLUG).$(printenv REPL_OWNER).repl.co/api/version/bump" \
  -H "Authorization: Bearer $RELEASER_TOKEN" \
  -s | jq '.'

echo "✅ Version bumped successfully"
```

2. Make it executable:
```bash
chmod +x deploy-hook.sh
```

#### Option B: Manual Version Bumping

For manual control over version increments:

```bash
# Bump version manually
curl -X POST https://your-app.repl.co/api/version/bump \
  -H "Authorization: Bearer $RELEASER_TOKEN"
```

#### Option C: CI/CD Integration

If using external CI/CD systems, integrate the version bump into your pipeline:

```yaml
# Example GitHub Actions step
- name: Bump Version
  run: |
    curl -X POST ${{ secrets.APP_URL }}/api/version/bump \
      -H "Authorization: Bearer ${{ secrets.RELEASER_TOKEN }}"
```

### 3. Frontend Integration

The version number can be displayed in your application:

```tsx
// Example React component
import { useQuery } from '@tanstack/react-query';

function VersionDisplay() {
  const { data: version } = useQuery({
    queryKey: ['/api/version'],
    refetchInterval: 5 * 60 * 1000 // Refresh every 5 minutes
  });

  return (
    <div className="text-xs text-muted-foreground">
      v{version?.version} (Build #{version?.buildNumber})
    </div>
  );
}
```

## Version Format

- **Format:** X.YZ (e.g., 1.00, 1.01, 1.02, ..., 1.99, 2.00)
- **Increment:** +0.01 per deployment
- **Precision:** 2 decimal places with proper floating-point handling
- **Range:** Supports versions from 1.00 to 999.99

## Security Features

- **Token-based authentication** prevents unauthorized version bumps
- **Environment variable protection** keeps tokens secure
- **Input validation** ensures version format integrity
- **Error handling** with detailed logging for debugging

## Troubleshooting

### Common Issues

1. **401 Unauthorized Error**
   - Check that `RELEASER_TOKEN` environment variable is set
   - Verify the token matches exactly (no extra spaces)
   - Ensure you're using the correct endpoint URL

2. **Version File Errors**
   - The system will create `version.json` automatically if missing
   - Check file permissions if running in restricted environments
   - Verify JSON format if manually editing version.json

3. **Floating Point Precision**
   - The system uses precise arithmetic to avoid JavaScript precision issues
   - Versions are always formatted to 2 decimal places
   - No precision loss occurs during increment operations

### Debug Commands

```bash
# Check current version
curl https://your-app.repl.co/api/version

# Test version bump (requires token)
curl -X POST https://your-app.repl.co/api/version/bump \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -v

# Check deployment environment
curl https://your-app.repl.co/api/debug/environment
```

## File Structure

```
project/
├── version.json              # Version data storage
├── VERSION_MANAGEMENT.md     # This documentation
└── server/
    └── routes.ts            # Version API implementation
```

## Best Practices

1. **Never commit RELEASER_TOKEN** to version control
2. **Use different tokens** for development and production
3. **Monitor version increments** to catch deployment issues
4. **Backup version.json** before major changes
5. **Test the bump endpoint** before setting up automation

## License and Support

This version management system is part of your application and follows the same licensing terms. For support or customization requests, refer to your project's main documentation.

---

**Last Updated:** January 13, 2025  
**Version System:** 1.0.0  
**Compatibility:** Node.js 18+, Express 4+