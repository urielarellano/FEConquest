import { getCharacterModel } from '@/models/character';
import { connectToDB } from '@/lib/mongoose';

export async function GET(req, context) {
  const Character = getCharacterModel(req);
  const { params } = context;

  try {
    const parries = await params;
    const char_name = parries.name
    await connectToDB();
    const character = await Character.findOne(
      { name: char_name },
      'name gender isChild fathers mothers personalSkill growthRates maxStats baseClass heartSets partnerSets buddySets Boon Bane pairUpSBonus pairUpRanks capturedIn -_id'
    );

    if (!character) {
      return Response.json({ error: 'Character not found' }, { status: 404 });
    }

    return Response.json(character);
  } catch (err) {
    return Response.json({ error: err.message }, { status: 500 });
  }
}
