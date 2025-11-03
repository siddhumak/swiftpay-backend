import { User as AppUser } from '../../users/models/user.model';

declare global {
  namespace Express {
    interface User extends AppUser {}
    
    interface Request {
      user?: AppUser | { mobile: string; email: string; roles: string[] };
    }
  }
}

