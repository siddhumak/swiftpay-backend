export interface User {
  userId: string;
  mobile: string;
  firstName: string;
  lastName: string;
  email: string;
  roles: string[];
  pinHash?: string;
  status: 'pending' | 'otp_verified' | 'active' | 'inactive' | 'blocked';
  isPhoneVerified: boolean;
  createdOn: Date;
}

