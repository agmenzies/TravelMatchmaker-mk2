declare module 'amadeus' {
  class Amadeus {
    constructor(config: any);
    shopping: {
      flightOffersSearch: {
        get(params: any): Promise<any>;
      };
      flightDestinations: {
        get(params: any): Promise<any>;
      };
      hotelOffersSearch: {
        get(params: any): Promise<any>;
      };
    };
    referenceData: {
      locations: {
        get(params: any): Promise<any>;
        hotels: {
          byCity: {
            get(params: any): Promise<any>;
          };
          byGeocode: {
            get(params: any): Promise<any>;
          };
        };
        cities: {
          get(params: any): Promise<any>;
        };
      };
    };
  }
  export = Amadeus;
}