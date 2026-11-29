export type Specialization = 'vocals' | 'guitar' | 'bass' | 'drums' | 'keys' | 'other';

export interface Profile {
  first_name: string;
  specialization: Specialization;
  specialization_display: string;
  bio: string;
  fee: string;
}

export interface User {
  id: number;
  username: string;
  profile: Profile;
}

export type ProfileChanges = Pick<Profile, 'first_name' | 'specialization' | 'bio' | 'fee'>;

export interface SpecializationOption {
  value: Specialization;
  label: string;
}

export interface AuthResponse {
  access: string;
  user?: User;
}
