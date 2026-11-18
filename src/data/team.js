// Add one object per creator. Leave unavailable fields empty instead of inventing information.
export const team = {
  name: '',
  introduction: '',
  story: '',
  email: '',
  members: [
    {
      id: 'member-1',
      name: '',
      role: '',
      bio: '',
      photo: '', // Local image path, for example /team/name.jpg in public/team/.
      links: {
        github: '',
        linkedin: '',
        portfolio: '',
      },
    },
  ],
}
