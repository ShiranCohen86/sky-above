// Airline and aircraft model names always stay in English, even in the Hebrew UI
window.TYPES = { B752:"Boeing 757", BCS1:"Airbus A220", E75L:"Embraer 175", CL60:"Bombardier Challenger" }; // only types not in ACINFO

window.AIRLINES_EN = {
  ELY:"El Al", ISR:"Israir", AIZ:"Arkia", RYR:"Ryanair", WZZ:"Wizz Air", WMT:"Wizz Air", WUK:"Wizz Air",
  EZY:"easyJet", EJU:"easyJet", EZS:"easyJet", THY:"Turkish Airlines", PGT:"Pegasus", UAE:"Emirates",
  FDB:"flydubai", ETD:"Etihad", DLH:"Lufthansa", AFR:"Air France", BAW:"British Airways", KLM:"KLM",
  AEE:"Aegean", AUA:"Austrian", SWR:"Swiss", ITY:"ITA Airways", LOT:"LOT", UAL:"United", DAL:"Delta", AAL:"American",
  RJA:"Royal Jordanian", MSR:"EgyptAir", ETH:"Ethiopian", BEL:"Brussels Airlines", TAP:"TAP Air Portugal",
  IBE:"Iberia", VLG:"Vueling", SAS:"SAS", FIN:"Finnair", CYP:"Cyprus Airways", TUS:"TUS Airways",
  BBG:"Bluebird", AHY:"Azerbaijan Airlines", UZB:"Uzbekistan Airways", AIC:"Air India", CPA:"Cathay Pacific",
  HVN:"Vietnam Airlines", SVA:"Saudia", GFA:"Gulf Air", QTR:"Qatar Airways", FDX:"FedEx", UPS:"UPS",
  CLX:"Cargolux", CAL:"China Airlines", HFY:"Hi Fly", SXS:"SunExpress", TOM:"TUI", TVS:"Smartwings",
  ENT:"Enter Air", BTI:"airBaltic", AEA:"Air Europa", NOZ:"Norwegian", NSZ:"Norwegian",
  ICL:"CAL Cargo", GTI:"Atlas Air", ADB:"Antonov Airlines", IAF:"Israeli Air Force", RCH:"US Air Force"
};
// Airline IATA code (on the ticket) to ICAO code (in the radio callsign). One IATA code can map to several airlines.
window.IATA_ICAO = {LY:"ELY","6H":"ISR",IZ:"AIZ",FR:"RYR",W6:"WZZ",W4:"WMT",W9:"WUK",U2:["EZY","EJU","EZS"],
  TK:"THY",PC:"PGT",EK:"UAE",FZ:"FDB",EY:"ETD",LH:"DLH",AF:"AFR",BA:"BAW",KL:"KLM",A3:"AEE",OS:"AUA",LX:"SWR",AZ:"ITY",LO:"LOT",
  UA:"UAL",DL:"DAL",AA:"AAL",RJ:"RJA",MS:"MSR",ET:"ETH",SN:"BEL",TP:"TAP",IB:"IBE",VY:"VLG",SK:"SAS",AY:"FIN",CY:"CYP",U8:"TUS",BZ:"BBG",J2:"AHY",HY:"UZB",
  AI:"AIC",CX:"CPA",VN:"HVN",SV:"SVA",GF:"GFA",QR:"QTR",FX:"FDX","5X":"UPS",CV:"CLX",CI:"CAL",XQ:"SXS",BY:"TOM",QS:"TVS",E4:"ENT",BT:"BTI",UX:"AEA",DY:"NOZ",D8:"NSZ"};
