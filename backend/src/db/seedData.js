/**
 * Rich realistic Indian Railways seed dataset:
 * - 30 major stations with real coordinates
 * - 16 trains with ordered routes, distances, and schedules
 * - Initial live tracking states covering On Time, Delayed, Not Started, Arrived, Cancelled
 */

const STATIONS = [
  { code: 'HWH', name: 'Howrah Junction', city: 'Kolkata', state: 'West Bengal', latitude: 22.5839, longitude: 88.3426, zone: 'ER', platforms: 23 },
  { code: 'SDAH', name: 'Sealdah', city: 'Kolkata', state: 'West Bengal', latitude: 22.5675, longitude: 88.3708, zone: 'ER', platforms: 21 },
  { code: 'KGP', name: 'Kharagpur Junction', city: 'Kharagpur', state: 'West Bengal', latitude: 22.3396, longitude: 87.3248, zone: 'SER', platforms: 12 },
  { code: 'ASN', name: 'Asansol Junction', city: 'Asansol', state: 'West Bengal', latitude: 23.6914, longitude: 86.9746, zone: 'ER', platforms: 7 },
  { code: 'DHN', name: 'Dhanbad Junction', city: 'Dhanbad', state: 'Jharkhand', latitude: 23.7908, longitude: 86.4292, zone: 'ECR', platforms: 8 },
  { code: 'GAYA', name: 'Gaya Junction', city: 'Gaya', state: 'Bihar', latitude: 24.8034, longitude: 84.9994, zone: 'ECR', platforms: 9 },
  { code: 'PNBE', name: 'Patna Junction', city: 'Patna', state: 'Bihar', latitude: 25.6036, longitude: 85.1376, zone: 'ECR', platforms: 10 },
  { code: 'DDU', name: 'Pt. Deen Dayal Upadhyaya Jn', city: 'Mughalsarai', state: 'Uttar Pradesh', latitude: 25.2804, longitude: 83.1204, zone: 'ECR', platforms: 8 },
  { code: 'BSB', name: 'Varanasi Junction', city: 'Varanasi', state: 'Uttar Pradesh', latitude: 25.3274, longitude: 82.9862, zone: 'NR', platforms: 9 },
  { code: 'PRYJ', name: 'Prayagraj Junction', city: 'Prayagraj', state: 'Uttar Pradesh', latitude: 25.4452, longitude: 81.8339, zone: 'NCR', platforms: 10 },
  { code: 'CNB', name: 'Kanpur Central', city: 'Kanpur', state: 'Uttar Pradesh', latitude: 26.4539, longitude: 80.3510, zone: 'NCR', platforms: 10 },
  { code: 'LKO', name: 'Lucknow Charbagh', city: 'Lucknow', state: 'Uttar Pradesh', latitude: 26.8318, longitude: 80.9212, zone: 'NR', platforms: 9 },
  { code: 'NDLS', name: 'New Delhi', city: 'New Delhi', state: 'Delhi', latitude: 28.6429, longitude: 77.2191, zone: 'NR', platforms: 16 },
  { code: 'AGC', name: 'Agra Cantt', city: 'Agra', state: 'Uttar Pradesh', latitude: 27.1578, longitude: 77.9899, zone: 'NCR', platforms: 6 },
  { code: 'GWL', name: 'Gwalior Junction', city: 'Gwalior', state: 'Madhya Pradesh', latitude: 26.2144, longitude: 78.1820, zone: 'NCR', platforms: 4 },
  { code: 'BPL', name: 'Bhopal Junction', city: 'Bhopal', state: 'Madhya Pradesh', latitude: 23.2683, longitude: 77.4134, zone: 'WCR', platforms: 6 },
  { code: 'NGP', name: 'Nagpur Junction', city: 'Nagpur', state: 'Maharashtra', latitude: 21.1520, longitude: 79.0887, zone: 'CR', platforms: 8 },
  { code: 'CSMT', name: 'Mumbai CSMT', city: 'Mumbai', state: 'Maharashtra', latitude: 18.9402, longitude: 72.8355, zone: 'CR', platforms: 18 },
  { code: 'PUNE', name: 'Pune Junction', city: 'Pune', state: 'Maharashtra', latitude: 18.5289, longitude: 73.8744, zone: 'CR', platforms: 6 },
  { code: 'ST', name: 'Surat', city: 'Surat', state: 'Gujarat', latitude: 21.2049, longitude: 72.8407, zone: 'WR', platforms: 4 },
  { code: 'BRC', name: 'Vadodara Junction', city: 'Vadodara', state: 'Gujarat', latitude: 22.3106, longitude: 73.1809, zone: 'WR', platforms: 7 },
  { code: 'ADI', name: 'Ahmedabad Junction', city: 'Ahmedabad', state: 'Gujarat', latitude: 23.0268, longitude: 72.6009, zone: 'WR', platforms: 12 },
  { code: 'JP', name: 'Jaipur Junction', city: 'Jaipur', state: 'Rajasthan', latitude: 26.9197, longitude: 75.7879, zone: 'NWR', platforms: 7 },
  { code: 'SC', name: 'Secunderabad Junction', city: 'Hyderabad', state: 'Telangana', latitude: 17.4344, longitude: 78.5013, zone: 'SCR', platforms: 10 },
  { code: 'BZA', name: 'Vijayawada Junction', city: 'Vijayawada', state: 'Andhra Pradesh', latitude: 16.5186, longitude: 80.6198, zone: 'SCR', platforms: 10 },
  { code: 'VSKP', name: 'Visakhapatnam Junction', city: 'Visakhapatnam', state: 'Andhra Pradesh', latitude: 17.7219, longitude: 83.2896, zone: 'ECoR', platforms: 8 },
  { code: 'BBS', name: 'Bhubaneswar', city: 'Bhubaneswar', state: 'Odisha', latitude: 20.2670, longitude: 85.8434, zone: 'ECoR', platforms: 6 },
  { code: 'MAS', name: 'Puratchi Thalaivar Dr. MGR Chennai Central', city: 'Chennai', state: 'Tamil Nadu', latitude: 13.0827, longitude: 80.2755, zone: 'SR', platforms: 17 },
  { code: 'SBC', name: 'KSR Bengaluru City', city: 'Bengaluru', state: 'Karnataka', latitude: 12.9781, longitude: 77.5715, zone: 'SWR', platforms: 10 },
  { code: 'MLDT', name: 'Malda Town', city: 'Malda', state: 'West Bengal', latitude: 25.0020, longitude: 88.1337, zone: 'ER', platforms: 7 },
  { code: 'NJP', name: 'New Jalpaiguri', city: 'Siliguri', state: 'West Bengal', latitude: 26.6845, longitude: 88.4423, zone: 'NFR', platforms: 8 },
  { code: 'GHY', name: 'Guwahati', city: 'Guwahati', state: 'Assam', latitude: 26.1818, longitude: 91.7510, zone: 'NFR', platforms: 7 }
];

// 16 trains with realistic corridors, stop sequences, cumulative km, and schedules
const TRAINS = [
  {
    train_number: '12301',
    train_name: 'Howrah - New Delhi Rajdhani Express',
    train_type: 'Rajdhani',
    average_speed_kmph: 88,
    runs_on: 'Mon, Tue, Wed, Thu, Fri, Sat',
    initial: { progress: 0.48, delay: 14, status: 'Delayed', speed: 84 },
    stops: [
      { code: 'HWH', km: 0, arr: null, dep: '16:50', day: 0, halt: 0, platform: '9' },
      { code: 'ASN', km: 200, arr: '18:56', dep: '18:58', day: 0, halt: 2, platform: '2' },
      { code: 'DHN', km: 259, arr: '19:45', dep: '19:50', day: 0, halt: 5, platform: '1' },
      { code: 'GAYA', km: 458, arr: '22:18', dep: '22:20', day: 0, halt: 2, platform: '3' },
      { code: 'DDU', km: 661, arr: '00:45', dep: '00:55', day: 1, halt: 10, platform: '4' },
      { code: 'PRYJ', km: 813, arr: '02:35', dep: '02:37', day: 1, halt: 2, platform: '1' },
      { code: 'CNB', km: 1007, arr: '04:40', dep: '04:45', day: 1, halt: 5, platform: '2' },
      { code: 'NDLS', km: 1447, arr: '10:05', dep: null, day: 1, halt: 0, platform: '16' }
    ]
  },
  {
    train_number: '12302',
    train_name: 'New Delhi - Howrah Rajdhani Express',
    train_type: 'Rajdhani',
    average_speed_kmph: 90,
    runs_on: 'Daily',
    initial: { progress: 0.34, delay: 0, status: 'On Time', speed: 94 },
    stops: [
      { code: 'NDLS', km: 0, arr: null, dep: '16:55', day: 0, halt: 0, platform: '12' },
      { code: 'CNB', km: 440, arr: '21:35', dep: '21:40', day: 0, halt: 5, platform: '3' },
      { code: 'PRYJ', km: 634, arr: '23:42', dep: '23:44', day: 0, halt: 2, platform: '1' },
      { code: 'DDU', km: 786, arr: '01:30', dep: '01:40', day: 1, halt: 10, platform: '2' },
      { code: 'GAYA', km: 989, arr: '03:58', dep: '04:00', day: 1, halt: 2, platform: '1' },
      { code: 'DHN', km: 1188, arr: '06:28', dep: '06:33', day: 1, halt: 5, platform: '2' },
      { code: 'HWH', km: 1447, arr: '09:55', dep: null, day: 1, halt: 0, platform: '9' }
    ]
  },
  {
    train_number: '22301',
    train_name: 'Howrah - New Jalpaiguri Vande Bharat Express',
    train_type: 'Vande Bharat',
    average_speed_kmph: 85,
    runs_on: 'Mon, Tue, Thu, Fri, Sat, Sun',
    initial: { progress: 0.62, delay: 4, status: 'On Time', speed: 92 },
    stops: [
      { code: 'HWH', km: 0, arr: null, dep: '05:55', day: 0, halt: 0, platform: '10' },
      { code: 'MLDT', km: 330, arr: '10:05', dep: '10:08', day: 0, halt: 3, platform: '1' },
      { code: 'NJP', km: 561, arr: '13:25', dep: null, day: 0, halt: 0, platform: '2' }
    ]
  },
  {
    train_number: '12002',
    train_name: 'New Delhi - Bhopal Shatabdi Express',
    train_type: 'Shatabdi',
    average_speed_kmph: 95,
    runs_on: 'Daily',
    initial: { progress: 0.55, delay: 9, status: 'Delayed', speed: 89 },
    stops: [
      { code: 'NDLS', km: 0, arr: null, dep: '06:00', day: 0, halt: 0, platform: '1' },
      { code: 'AGC', km: 195, arr: '07:50', dep: '07:55', day: 0, halt: 5, platform: '1' },
      { code: 'GWL', km: 313, arr: '09:10', dep: '09:15', day: 0, halt: 5, platform: '2' },
      { code: 'BPL', km: 702, arr: '14:25', dep: null, day: 0, halt: 0, platform: '1' }
    ]
  },
  {
    train_number: '12839',
    train_name: 'Howrah - Chennai Mail',
    train_type: 'Mail/Express',
    average_speed_kmph: 64,
    runs_on: 'Daily',
    initial: { progress: 0.41, delay: 22, status: 'Delayed', speed: 60 },
    stops: [
      { code: 'HWH', km: 0, arr: null, dep: '23:55', day: 0, halt: 0, platform: '21' },
      { code: 'KGP', km: 116, arr: '01:35', dep: '01:40', day: 1, halt: 5, platform: '3' },
      { code: 'BBS', km: 437, arr: '06:30', dep: '06:35', day: 1, halt: 5, platform: '1' },
      { code: 'VSKP', km: 880, arr: '13:20', dep: '13:40', day: 1, halt: 20, platform: '4' },
      { code: 'BZA', km: 1230, arr: '19:10', dep: '19:20', day: 1, halt: 10, platform: '6' },
      { code: 'MAS', km: 1661, arr: '03:15', dep: null, day: 2, halt: 0, platform: '5' }
    ]
  },
  {
    train_number: '12860',
    train_name: 'Gitanjali Superfast Express',
    train_type: 'Superfast',
    average_speed_kmph: 68,
    runs_on: 'Daily',
    initial: { progress: 0.72, delay: 18, status: 'Delayed', speed: 66 },
    stops: [
      { code: 'CSMT', km: 0, arr: null, dep: '06:00', day: 0, halt: 0, platform: '14' },
      { code: 'PUNE', km: 192, arr: '09:10', dep: '09:15', day: 0, halt: 5, platform: '2' },
      { code: 'NGP', km: 1030, arr: '21:15', dep: '21:25', day: 0, halt: 10, platform: '1' },
      { code: 'KGP', km: 1852, arr: '10:30', dep: '10:35', day: 1, halt: 5, platform: '2' },
      { code: 'HWH', km: 1968, arr: '12:30', dep: null, day: 1, halt: 0, platform: '18' }
    ]
  },
  {
    train_number: '12951',
    train_name: 'Mumbai - New Delhi Tejas Rajdhani',
    train_type: 'Rajdhani',
    average_speed_kmph: 92,
    runs_on: 'Daily',
    initial: { progress: 0.28, delay: 0, status: 'On Time', speed: 96 },
    stops: [
      { code: 'CSMT', km: 0, arr: null, dep: '17:00', day: 0, halt: 0, platform: '16' },
      { code: 'ST', km: 263, arr: '19:45', dep: '19:50', day: 0, halt: 5, platform: '1' },
      { code: 'BRC', km: 392, arr: '21:08', dep: '21:18', day: 0, halt: 10, platform: '2' },
      { code: 'JP', km: 970, arr: '03:45', dep: '03:55', day: 1, halt: 10, platform: '1' },
      { code: 'NDLS', km: 1384, arr: '08:32', dep: null, day: 1, halt: 0, platform: '3' }
    ]
  },
  {
    train_number: '12267',
    train_name: 'Mumbai Central - Ahmedabad Duronto',
    train_type: 'Duronto',
    average_speed_kmph: 80,
    runs_on: 'Daily',
    initial: { progress: 1.0, delay: 0, status: 'Arrived', speed: 0 },
    stops: [
      { code: 'CSMT', km: 0, arr: null, dep: '23:25', day: 0, halt: 0, platform: '11' },
      { code: 'ST', km: 263, arr: '02:35', dep: '02:38', day: 1, halt: 3, platform: '2' },
      { code: 'BRC', km: 392, arr: '04:05', dep: '04:10', day: 1, halt: 5, platform: '1' },
      { code: 'ADI', km: 492, arr: '05:55', dep: null, day: 1, halt: 0, platform: '4' }
    ]
  },
  {
    train_number: '12627',
    train_name: 'Karnataka Express',
    train_type: 'Superfast',
    average_speed_kmph: 66,
    runs_on: 'Daily',
    initial: { progress: 0.51, delay: 32, status: 'Delayed', speed: 62 },
    stops: [
      { code: 'SBC', km: 0, arr: null, dep: '19:20', day: 0, halt: 0, platform: '1' },
      { code: 'SC', km: 615, arr: '05:30', dep: '05:45', day: 1, halt: 15, platform: '1' },
      { code: 'NGP', km: 1190, arr: '14:15', dep: '14:25', day: 1, halt: 10, platform: '3' },
      { code: 'BPL', km: 1580, arr: '20:20', dep: '20:30', day: 1, halt: 10, platform: '2' },
      { code: 'GWL', km: 1969, arr: '01:55', dep: '02:00', day: 2, halt: 5, platform: '1' },
      { code: 'AGC', km: 2087, arr: '03:35', dep: '03:40', day: 2, halt: 5, platform: '2' },
      { code: 'NDLS', km: 2282, arr: '09:00', dep: null, day: 2, halt: 0, platform: '7' }
    ]
  },
  {
    train_number: '12615',
    train_name: 'Grand Trunk Express',
    train_type: 'Superfast',
    average_speed_kmph: 65,
    runs_on: 'Daily',
    initial: { progress: 0.22, delay: 5, status: 'On Time', speed: 70 },
    stops: [
      { code: 'MAS', km: 0, arr: null, dep: '18:50', day: 0, halt: 0, platform: '6' },
      { code: 'BZA', km: 431, arr: '01:15', dep: '01:25', day: 1, halt: 10, platform: '1' },
      { code: 'NGP', km: 1094, arr: '11:20', dep: '11:30', day: 1, halt: 10, platform: '2' },
      { code: 'BPL', km: 1484, arr: '17:20', dep: '17:30', day: 1, halt: 10, platform: '1' },
      { code: 'AGC', km: 1991, arr: '00:50', dep: '00:55', day: 2, halt: 5, platform: '3' },
      { code: 'NDLS', km: 2186, arr: '05:05', dep: null, day: 2, halt: 0, platform: '4' }
    ]
  },
  {
    train_number: '12309',
    train_name: 'Rajendra Nagar - New Delhi Tejas Rajdhani',
    train_type: 'Rajdhani',
    average_speed_kmph: 86,
    runs_on: 'Daily',
    initial: { progress: 0.65, delay: 12, status: 'Delayed', speed: 82 },
    stops: [
      { code: 'PNBE', km: 0, arr: null, dep: '19:10', day: 0, halt: 0, platform: '1' },
      { code: 'DDU', km: 212, arr: '21:55', dep: '22:05', day: 0, halt: 10, platform: '3' },
      { code: 'PRYJ', km: 364, arr: '23:55', dep: '23:57', day: 0, halt: 2, platform: '2' },
      { code: 'CNB', km: 558, arr: '02:05', dep: '02:10', day: 1, halt: 5, platform: '1' },
      { code: 'NDLS', km: 998, arr: '07:40', dep: null, day: 1, halt: 0, platform: '2' }
    ]
  },
  {
    train_number: '12505',
    train_name: 'North East Express',
    train_type: 'Superfast',
    average_speed_kmph: 62,
    runs_on: 'Daily',
    initial: { progress: 0.38, delay: 25, status: 'Delayed', speed: 58 },
    stops: [
      { code: 'GHY', km: 0, arr: null, dep: '12:40', day: 0, halt: 0, platform: '1' },
      { code: 'NJP', km: 405, arr: '19:20', dep: '19:30', day: 0, halt: 10, platform: '3' },
      { code: 'MLDT', km: 636, arr: '23:10', dep: '23:20', day: 0, halt: 10, platform: '2' },
      { code: 'PNBE', km: 985, arr: '05:35', dep: '05:45', day: 1, halt: 10, platform: '4' },
      { code: 'DDU', km: 1197, arr: '09:15', dep: '09:25', day: 1, halt: 10, platform: '5' },
      { code: 'CNB', km: 1543, arr: '15:00', dep: '15:05', day: 1, halt: 5, platform: '4' },
      { code: 'NDLS', km: 1983, arr: '21:50', dep: null, day: 1, halt: 0, platform: '9' }
    ]
  },
  {
    train_number: '12429',
    train_name: 'Lucknow - New Delhi AC Superfast',
    train_type: 'Superfast',
    average_speed_kmph: 74,
    runs_on: 'Daily',
    initial: { progress: 0.0, delay: 0, status: 'Not Started', speed: 0 },
    stops: [
      { code: 'LKO', km: 0, arr: null, dep: '23:30', day: 0, halt: 0, platform: '2' },
      { code: 'CNB', km: 74, arr: '00:50', dep: '00:55', day: 1, halt: 5, platform: '3' },
      { code: 'NDLS', km: 514, arr: '07:25', dep: null, day: 1, halt: 0, platform: '6' }
    ]
  },
  {
    train_number: '22691',
    train_name: 'Bengaluru - Hazrat Nizamuddin Rajdhani',
    train_type: 'Rajdhani',
    average_speed_kmph: 84,
    runs_on: 'Daily',
    initial: { progress: 0.44, delay: 7, status: 'On Time', speed: 86 },
    stops: [
      { code: 'SBC', km: 0, arr: null, dep: '20:00', day: 0, halt: 0, platform: '8' },
      { code: 'SC', km: 615, arr: '06:45', dep: '07:00', day: 1, halt: 15, platform: '2' },
      { code: 'NGP', km: 1190, arr: '14:40', dep: '14:45', day: 1, halt: 5, platform: '1' },
      { code: 'BPL', km: 1580, arr: '19:50', dep: '19:58', day: 1, halt: 8, platform: '3' },
      { code: 'AGC', km: 2087, arr: '02:15', dep: '02:17', day: 2, halt: 2, platform: '1' },
      { code: 'NDLS', km: 2282, arr: '05:30', dep: null, day: 2, halt: 0, platform: '5' }
    ]
  },
  {
    train_number: '12863',
    train_name: 'Howrah - SMVT Bengaluru Superfast',
    train_type: 'Superfast',
    average_speed_kmph: 65,
    runs_on: 'Daily',
    initial: { progress: 0.78, delay: 16, status: 'Delayed', speed: 63 },
    stops: [
      { code: 'HWH', km: 0, arr: null, dep: '20:35', day: 0, halt: 0, platform: '22' },
      { code: 'KGP', km: 116, arr: '22:18', dep: '22:23', day: 0, halt: 5, platform: '4' },
      { code: 'BBS', km: 437, arr: '03:15', dep: '03:20', day: 1, halt: 5, platform: '2' },
      { code: 'VSKP', km: 880, arr: '09:50', dep: '10:10', day: 1, halt: 20, platform: '1' },
      { code: 'BZA', km: 1230, arr: '15:35', dep: '15:45', day: 1, halt: 10, platform: '3' },
      { code: 'SBC', km: 1960, arr: '06:45', dep: null, day: 2, halt: 0, platform: '4' }
    ]
  },
  {
    train_number: '12345',
    train_name: 'Saraighat Superfast Express',
    train_type: 'Superfast',
    average_speed_kmph: 66,
    runs_on: 'Daily',
    initial: { progress: 0.0, delay: 0, status: 'Cancelled', speed: 0 },
    stops: [
      { code: 'HWH', km: 0, arr: null, dep: '15:55', day: 0, halt: 0, platform: '8' },
      { code: 'MLDT', km: 330, arr: '21:10', dep: '21:20', day: 0, halt: 10, platform: '1' },
      { code: 'NJP', km: 561, arr: '01:05', dep: '01:15', day: 1, halt: 10, platform: '2' },
      { code: 'GHY', km: 966, arr: '09:40', dep: null, day: 1, halt: 0, platform: '3' }
    ]
  },
  {
    train_number: '12957',
    train_name: 'Swarna Jayanti Rajdhani Express',
    train_type: 'Rajdhani',
    average_speed_kmph: 85,
    runs_on: 'Daily',
    initial: { progress: 0.59, delay: 3, status: 'On Time', speed: 88 },
    stops: [
      { code: 'ADI', km: 0, arr: null, dep: '17:45', day: 0, halt: 0, platform: '1' },
      { code: 'JP', km: 622, arr: '01:55', dep: '02:05', day: 1, halt: 10, platform: '2' },
      { code: 'NDLS', km: 930, arr: '07:30', dep: null, day: 1, halt: 0, platform: '10' }
    ]
  },
  {
    train_number: '12561',
    train_name: 'Swatantrata Senani Express',
    train_type: 'Superfast',
    average_speed_kmph: 61,
    runs_on: 'Daily',
    initial: { progress: 0.45, delay: 40, status: 'Delayed', speed: 54 },
    stops: [
      { code: 'PNBE', km: 0, arr: null, dep: '20:45', day: 0, halt: 0, platform: '2' },
      { code: 'BSB', km: 235, arr: '00:45', dep: '00:55', day: 1, halt: 10, platform: '4' },
      { code: 'PRYJ', km: 360, arr: '03:15', dep: '03:20', day: 1, halt: 5, platform: '3' },
      { code: 'CNB', km: 554, arr: '06:25', dep: '06:30', day: 1, halt: 5, platform: '5' },
      { code: 'NDLS', km: 994, arr: '12:35', dep: null, day: 1, halt: 0, platform: '11' }
    ]
  }
];

module.exports = { STATIONS, TRAINS };
