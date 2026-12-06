// Relais TURN (facultatif mais conseillé) : quand deux appareils n'arrivent pas à se connecter
// directement (box stricte, wifi public, 4G…), le jeu passe par un relais.
// Le relais de PeerJS est utilisé par défaut, mais il est gratuit et souvent saturé.
//
// Pour un relais fiable : crée un compte gratuit sur https://www.metered.ca/tools/openrelay/
// (20 Go/mois offerts), puis colle ici l'adresse « credentials » fournie, du genre :
//   https://TON-APP.metered.live/api/v1/turn/credentials?apiKey=TA_CLE
export const TURN_CREDENTIALS_URL = 'https://hippopoprout.metered.live/api/v1/turn/credentials?apiKey=4ac4b42554e8e476a8ff313c7bc5e05e2d48';
// Ou des serveurs fixes : [{ urls: 'turns:exemple.com:443', username: '…', credential: '…' }]
export const EXTRA_ICE = [];
