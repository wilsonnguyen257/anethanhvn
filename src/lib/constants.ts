export const CHURCH_INFO = {
  NAME: {
    vi: 'Cộng Đoàn Công Giáo Việt Nam Thánh Anê Lê Thị Thành',
    en: 'Vietnamese Catholic Community St Ane Le Thi Thanh'
  },
  ADDRESS: 'St Clare Catholic Church, 138 Woodhouse Grove, Box Hill North VIC 3129',
  PHONE: '0422-400-116',
  EMAIL: 'anethanhvn@gmail.com',
  FACEBOOK_URL: 'https://www.facebook.com/anethanhvn',
  FACEBOOK_DISPLAY: 'facebook.com/anethanhvn',
  MASS_TIME: {
    vi: 'Chúa Nhật 5:00pm - 6:00pm',
    en: 'Sunday 5:00pm - 6:00pm'
  },
  MASS_SCHEDULE_SHORT: 'Sunday 5pm',
  // The start time as people say it aloud, and the hour Mass ends (Melbourne
  // time) — after which the homepage rolls "this Sunday" on to next week.
  MASS_START: {
    vi: '5 giờ chiều',
    en: '5:00 pm'
  },
  MASS_START_HOUR: 17,
  MASS_END_HOUR: 18,
  // The whole Mass window, for places that list the schedule (footer, Events).
  MASS_RANGE: {
    vi: '5 – 6 giờ chiều',
    en: '5:00 – 6:00 pm'
  },
  // Most Sunday Masses are in Vietnamese; the third Sunday of each month is
  // the youth Mass, celebrated in English.
  ENGLISH_MASS_WEEK_OF_MONTH: 3,
  PHONE_DISPLAY: '0422 400 116',
  CONFESSION_TIME: {
    vi: 'Trước Thánh Lễ 30 phút',
    en: '30 minutes before Mass'
  },
  MAPS_LINK: 'https://maps.google.com/?q=138+Woodhouse+Grove,+Box+Hill+North+VIC+3129',
  MAPS_EMBED_URL: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3150.982869339574!2d145.11869731531985!3d-37.81564207974633!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x6ad6404f2b6c09f9%3A0x5045675218ce6e0!2s138%20Woodhouse%20Grove%2C%20Box%20Hill%20North%20VIC%203129!5e0!3m2!1sen!2sau!4v1734134400000!5m2!1sen!2sau'
};

// Bank transfer details shown on the Give page. Left blank until the
// committee confirms them: a blank value shows "—" and hides its copy button.
export const BANK_DETAILS = {
  ACCOUNT_NAME: '',
  BSB: '',
  ACCOUNT_NUMBER: '',
};

export const UI_CONSTANTS = {
  SECTION_PADDING: 'py-20 md:py-24',
  SECTION_GAP: 'gap-12 md:gap-16'
};
