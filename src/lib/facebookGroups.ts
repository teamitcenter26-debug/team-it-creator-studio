/**
 * Facebook Groups linked to the owner's Pages (owner instruction,
 * voice call 2026-12-17: the Facebook groups must be present on
 * the website). Each group is administered by its Page and the
 * owner's profile. Join links open the group on Facebook.
 */
export type FacebookGroup = {
  name: string;
  url: string;
  topic: string;
};

export const FACEBOOK_GROUPS: FacebookGroup[] = [
  {
    name: "Tarantula Fans Club",
    url: "https://www.facebook.com/groups/1479959657538859",
    topic: "Tarantula keeping, care tips and keeper stories.",
  },
  {
    name: "World Health Awareness",
    url: "https://www.facebook.com/groups/1398664765527231",
    topic: "Everyday health awareness and prevention tips.",
  },
  {
    name: "Capybara",
    url: "https://www.facebook.com/groups/1654522039577254",
    topic: "Capybara photos, facts and gentle moments.",
  },
  {
    name: "Pet Lovers",
    url: "https://www.facebook.com/groups/1532352942138036",
    topic: "Dogs, cats and the people who love them.",
  },
  {
    name: "Firefighter Lovers",
    url: "https://www.facebook.com/groups/1053339484454052",
    topic: "Fire safety, training and firefighter life.",
  },
];
