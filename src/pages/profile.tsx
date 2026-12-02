import { useState, useEffect } from 'react';
import { getGetProfileQueryKey, useGetProfile, useUpdateProfile } from '../api-client';
import { useAuth } from '../authentication/auth-context';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '../components/ui/form';
import { Avatar, AvatarFallback, AvatarImage } from '../components/ui/avatar';
import { Loader2, Camera, Facebook, Instagram, Linkedin, MapPin, GraduationCap, BriefcaseBusiness } from 'lucide-react';
import { useToast } from '../hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';

const profileSchema = z.object({
  name: z.string(),
  role: z.string(),
  location: z.string(),
  bio: z.string().max(500, "Bio is too long").optional(),
  graduationYear: z.number().int().min(1900).max(2200).nullable(),
  interests: z.string().optional(), // Will split into array on submit
});

type ProfileFormValues = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const { user } = useAuth();
  const { data: profile, isLoading, isError, refetch } = useGetProfile({
    query: {
      enabled: Boolean(user),
      retry: false,
    },
  });
  const updateProfile = useUpdateProfile();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: '',
      role: '',
      location: '',
      bio: '',
      graduationYear: null,
      interests: '',
    }
  });

  // Init form when profile loads
  useEffect(() => {
    if (profile && !editing) {
      form.reset({
        name: profile.name || '',
        role: profile.role || '',
        location: profile.location || '',
        bio: profile.bio || '',
        graduationYear: profile.graduationYear,
        interests: profile.interests ? profile.interests.join(', ') : '',
      });
    }
  }, [profile, form, editing]);

  const onSubmit = (data: ProfileFormValues) => {
    const interestsArray = data.interests 
      ? data.interests.split(',').map(i => i.trim()).filter(Boolean)
      : [];

    updateProfile.mutate({
      data: {
        name: data.name.trim(),
        role: data.role.trim(),
        location: data.location.trim(),
        bio: data.bio?.trim() ?? '',
        graduationYear: data.graduationYear,
        interests: interestsArray,
      }
    }, {
      onSuccess: (updatedProfile) => {
        toast({ title: "Profile updated", description: "Your changes have been saved." });
        queryClient.setQueryData(getGetProfileQueryKey(), updatedProfile);
        void queryClient.invalidateQueries({ queryKey: ['/api/v1/dashboard'] });
        setEditing(false);
        setSaved(true);
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to update profile.", variant: "destructive" });
      }
    });
  };

  if (isLoading) {
    return (
      <div className="max-w-[1120px] mx-auto space-y-6 animate-pulse">
        <div className="h-10 w-48 bg-secondary rounded-md" />
        <div className="h-64 bg-card rounded-2xl" />
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="mx-auto max-w-[1120px] space-y-6">
        <header className="border-b border-[#cbd9e7] pb-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">JKCF member community</p>
          <h1 className="mt-1 font-display text-2xl font-medium tracking-[-0.03em]">Profile</h1>
        </header>
        <div role="alert" data-testid="status-profile-load-error" className="rounded-xl border border-destructive/30 bg-destructive/5 p-5">
          <p className="font-semibold">Could not load your profile from the database.</p>
          <p className="mt-1 text-sm text-muted-foreground">Your saved information has not been replaced with sample data.</p>
          <Button type="button" variant="outline" className="mt-4" onClick={() => void refetch()}>Try again</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1120px] mx-auto space-y-6 animate-in fade-in duration-500">
      <header className="flex items-center justify-between border-b border-[#cbd9e7] pb-4">
        <div><p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2756B4]">JKCF member community</p><h1 className="mt-1 font-display text-2xl font-medium tracking-[-0.03em]">Profile</h1></div>
        {editing ? (
          <Button type="button" variant="outline" onClick={() => { form.reset({ name: profile.name, role: profile.role, location: profile.location, bio: profile.bio, graduationYear: profile.graduationYear, interests: profile.interests.join(', ') }); setEditing(false); }}>
            Cancel editing
          </Button>
        ) : (
          <Button type="button" onClick={() => { form.reset({ name: profile.name, role: profile.role, location: profile.location, bio: profile.bio, graduationYear: profile.graduationYear, interests: profile.interests.join(', ') }); setSaved(false); setEditing(true); }} data-testid="button-edit-profile">
            Edit profile
          </Button>
        )}
      </header>

      {saved && (
        <div role="status" data-testid="status-profile-saved" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          Your profile changes were saved to your account.
        </div>
      )}
      {updateProfile.isError && (
        <div role="alert" data-testid="status-profile-save-error" className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Your profile could not be saved to the database. Please try again.
        </div>
      )}

      <Card className="border-[#cbd9e7] bg-white shadow-sm">
          <CardHeader><CardTitle>Account details</CardTitle><CardDescription>Your sign-in email is managed by your organization and cannot be edited here. Profile details below can be updated by you.</CardDescription></CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-3">
          <div><p className="text-xs text-muted-foreground">Email</p><p className="mt-1 break-all text-sm font-medium" data-testid="text-profile-email"><a className="text-primary" href={user?.email ? `mailto:${user.email}` : undefined}>{user?.email || 'Not provided'}</a></p></div>
          <div><p className="text-xs text-muted-foreground">Mobile number</p><p className="mt-1 text-sm font-medium" data-testid="text-profile-mobile">{user?.mobileNumber || 'Not provided'}</p></div>
          <div><p className="text-xs text-muted-foreground">Organization</p><p className="mt-1 text-sm font-medium">{user?.organizationName || 'Not provided'}</p></div>
        </CardContent>
      </Card>

      <Card className="overflow-hidden border-[#cbd9e7] bg-white shadow-sm">
        <div className="relative h-40 overflow-hidden bg-[#dbe9f5]">
          <div className="absolute inset-y-0 right-0 w-1/2 bg-[#c8ddef]" />
          <div className="absolute -right-16 top-8 h-48 w-[520px] rotate-[-12deg] border-y-[18px] border-white/35" />
        </div>
        <CardContent className="relative p-5 pt-0 sm:p-7 sm:pt-0">
          <div className="mb-6 flex flex-col items-start gap-4 border-b border-[#e5ebf2] pb-6 sm:flex-row sm:items-end">
            <div className="relative">
              <Avatar className="h-28 w-28 border-4 border-white shadow-md -mt-14">
                <AvatarImage src={profile?.avatarUrl || ''} />
                <AvatarFallback className="bg-[#2756B4] text-3xl text-white">
                  {profile?.name?.charAt(0) || 'U'}
                </AvatarFallback>
              </Avatar>
              <Button size="icon" variant="secondary" className="absolute bottom-0 right-0 h-8 w-8 rounded-full shadow-sm">
                <Camera className="h-4 w-4" />
              </Button>
            </div>
            <div className="min-w-0 flex-1 pb-1">
              <h2 className="font-display text-2xl font-medium text-[#17344a]" data-testid="text-profile-name">{profile.name}</h2>
              <p className="mt-1 text-sm font-medium text-[#52708a]">{profile?.role}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-[#7895ad]">
                  {profile.location && <span className="inline-flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{profile.location}</span>}
                  {profile?.graduationYear != null && <span className="inline-flex items-center gap-1.5"><GraduationCap className="h-3.5 w-3.5" />Class of {profile.graduationYear}</span>}
                <span className="inline-flex items-center gap-1.5"><BriefcaseBusiness className="h-3.5 w-3.5" />{user?.userType === 'INTERNAL' ? 'JKCF staff member' : 'JKCF community member'}</span>
              </div>
            </div>
            <div className="flex items-center gap-2 pb-1">
              <a href="https://www.linkedin.com/" target="_blank" rel="noreferrer" aria-label="LinkedIn profile" className="flex h-9 w-9 items-center justify-center rounded-md border border-[#cbd9e7] text-[#2756B4] transition-colors hover:bg-[#e4edf8]"><Linkedin className="h-4 w-4" /></a>
              <a href="https://www.facebook.com/" target="_blank" rel="noreferrer" aria-label="Facebook profile" className="flex h-9 w-9 items-center justify-center rounded-md border border-[#cbd9e7] text-[#2756B4] transition-colors hover:bg-[#e4edf8]"><Facebook className="h-4 w-4" /></a>
              <a href="https://www.instagram.com/" target="_blank" rel="noreferrer" aria-label="Instagram profile" className="flex h-9 w-9 items-center justify-center rounded-md border border-[#cbd9e7] text-[#2756B4] transition-colors hover:bg-[#e4edf8]"><Instagram className="h-4 w-4" /></a>
            </div>
          </div>

          <div className="mb-7 grid gap-4 md:grid-cols-[1.15fr_0.85fr]">
            <div className="rounded-lg border border-[#e1e8f0] p-5">
              <p className="text-xs font-bold text-[#17344a]">About</p>
              <p className="mt-2 text-sm leading-6 text-[#52708a]">{profile?.bio || 'No introduction added yet.'}</p>
            </div>
            <div className="rounded-lg border border-[#e1e8f0] p-5">
              <p className="text-xs font-bold text-[#17344a]">Interests</p>
              <div className="mt-3 flex flex-wrap gap-2">{profile.interests.length ? profile.interests.map((interest) => <span key={interest} className="rounded-full bg-[#e4edf8] px-3 py-1.5 text-xs font-semibold text-[#2756B4]">{interest}</span>) : <span className="text-sm text-muted-foreground">No interests added yet.</span>}</div>
            </div>
          </div>

          <div className="mb-5 border-b border-[#e5ebf2] pb-4">
            <h3 className="font-display text-xl font-medium text-[#17344a]">Profile details</h3>
            <p className="mt-1 text-sm text-[#52708a]">Keep your information current so the right people can find you.</p>
          </div>

          {editing ? (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid gap-6 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name</FormLabel>
                      <FormControl>
                         <Input {...field} data-testid="input-profile-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Current Role / Title</FormLabel>
                      <FormControl>
                         <Input {...field} placeholder="e.g. Software Engineer, Student" data-testid="input-profile-role" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="location"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Location</FormLabel>
                      <FormControl>
                         <Input {...field} placeholder="e.g. San Francisco, CA" data-testid="input-profile-location" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="graduationYear"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Cohort / Graduation Year</FormLabel>
                      <FormControl>
                         <Input
                           type="number"
                           min={1900}
                           max={2200}
                           value={field.value ?? ''}
                           onChange={(event) => field.onChange(event.target.value === '' ? null : Number(event.target.value))}
                           data-testid="input-profile-year"
                         />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="bio"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bio</FormLabel>
                    <FormControl>
                      <Textarea 
                        {...field} 
                        placeholder="Tell the community a bit about yourself..." 
                        className="resize-none min-h-[100px]"
                         data-testid="textarea-profile-bio"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="interests"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Interests (comma separated)</FormLabel>
                    <FormControl>
                         <Input {...field} placeholder="e.g. Machine Learning, Policy, Design" data-testid="input-profile-interests" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end gap-3 pt-4">
                <Button type="button" variant="outline" onClick={() => { form.reset({ name: profile.name, role: profile.role, location: profile.location, bio: profile.bio, graduationYear: profile.graduationYear, interests: profile.interests.join(', ') }); setEditing(false); }}>
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={updateProfile.isPending || !form.formState.isDirty}
                  className="rounded-full px-8"
                  data-testid="button-save-profile"
                >
                  {updateProfile.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Save Changes
                </Button>
              </div>
            </form>
          </Form>
          ) : (
            <section className="rounded-lg border border-[#e1e8f0] p-5" aria-labelledby="profile-details-heading">
              <h3 id="profile-details-heading" className="font-display text-xl font-medium text-[#17344a]">Profile details</h3>
              <p className="mt-1 text-sm text-[#52708a]">Your information is saved to your JKCF profile.</p>
              <dl className="mt-5 grid gap-5 sm:grid-cols-2">
                <div><dt className="text-xs text-muted-foreground">Full name</dt><dd className="mt-1 text-sm font-medium">{profile.name || 'Not provided'}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Current role / title</dt><dd className="mt-1 text-sm font-medium">{profile.role || 'Not provided'}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Location</dt><dd className="mt-1 text-sm font-medium">{profile.location || 'Not provided'}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Cohort / graduation year</dt><dd className="mt-1 text-sm font-medium">{profile.graduationYear ?? 'Not provided'}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">About</dt><dd className="mt-1 whitespace-pre-wrap text-sm font-medium">{profile.bio || 'Not provided'}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Interests</dt><dd className="mt-1 text-sm font-medium">{profile.interests.length ? profile.interests.join(', ') : 'Not provided'}</dd></div>
              </dl>
            </section>
          )}

        </CardContent>
      </Card>
    </div>
  );
}