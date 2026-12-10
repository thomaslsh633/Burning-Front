// Test data whose every squad uses one veterancy class with the given rank effects, so rule tests do not follow the
// tuned table in data/balance/veterancy.json.
export const withVet = (data, ranks) => ({ ...data, balance: { ...data.balance, veterancy: { ...data.balance.veterancy, squads: {}, classes: [{ id: 'test', match: [{}], tested: [], ranks }] } } });
