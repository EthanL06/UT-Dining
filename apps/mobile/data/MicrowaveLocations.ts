type MicrowaveLocation = {
  name: string;
  address: string;
  coordinates: {
    latitude: number;
    longitude: number;
  };
  description: string;
  note?: string;
};

export const MICROWAVE_LOCATIONS = [
  {
    name: 'Art Building & Museum (ART)',
    address: '2301 San Jacinto Blvd, Austin, TX 78705',
    coordinates: {
      latitude: 30.28633,
      longitude: -97.732888,
    },
    description: 'Found on the 1st floor in the Mary Crouch Student Room.',
  },
  {
    name: 'Patton Hall (RLP)',
    address: '305 E 23rd St, Austin, TX 78712',
    coordinates: {
      latitude: 30.285155,
      longitude: -97.735122,
    },
    description: '2nd floor, LAH office.',
    note: 'LAH Students Only',
  },
  {
    name: 'Dealey Center for New Media (DMC)',
    address: '300 W Dean Keeton St, Austin, TX 78712',
    coordinates: {
      latitude: 30.290061,
      longitude: -97.740934,
    },
    description: '3rd floor, Grad Student Lounge (3.108).',
    note: 'Graduate Students Only',
  },
  {
    name: 'Norman Hackerman Building (NHB)',
    address: '100 E 24TH ST, Austin, TX 78712',
    coordinates: {
      latitude: 30.287518,
      longitude: -97.737374,
    },
    description: '2nd to 6th floors, break areas near the east stairwell.',
  },
  {
    name: 'Student Services Building (SSB)',
    address: '100 W Dean Keeton St, Austin, TX 78712',
    coordinates: {
      latitude: 30.290381,
      longitude: -97.738249,
    },
    description: 'Ground floor, vending machine area.',
  },
  {
    name: 'Sutton Hall (SUT)',
    address: '305 Inner Campus Drive, Austin, TX 78705',
    coordinates: {
      latitude: 30.284919,
      longitude: -97.741036,
    },
    description: '2nd floor, Student Lounge (2.134).',
  },
  {
    name: 'The Texas Union (UNB)',
    address: '2308 Whitis Ave, Austin, TX 78712',
    coordinates: {
      latitude: 30.286406,
      longitude: -97.741169,
    },
    description: '1st floor, near Tower Burger and Fries.',
  },
  {
    name: 'William C. Powers, Jr. Center (WCP)',
    address: '2201 Speedway, Austin, TX 78712',
    coordinates: {
      latitude: 30.285143,
      longitude: -97.735896,
    },
    description: "Ground floor, next to Hook 'em Hut.",
  },
  {
    name: 'Graduate School of Business (GSB)',
    address: '100 W 21st St, Austin, TX 78712',
    coordinates: {
      latitude: 30.284182,
      longitude: -97.738335,
    },
    description: "3rd floor Student Lounge (3.328), near O's Cafe.",
  },
] as const satisfies MicrowaveLocation[];
