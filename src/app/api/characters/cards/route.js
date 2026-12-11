import { getCharacterModel } from '@/models/character';
import { connectToDB } from '@/lib/mongoose';

export async function GET(req) {
  const Character = getCharacterModel(req);
  try {
    await connectToDB();
    const cards = await Character.find(
      {},
      'name gender isChild fathers mothers startingClass startLevel baseStats growthRates startingClassGrowthRates startingWeapons -_id'
    ).sort({ _id: 1 });
    return Response.json(cards);
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
