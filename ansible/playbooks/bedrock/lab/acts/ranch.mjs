// lab.mjs act acts/ranch.mjs 148.5 65 8.5
export default async ({ player, dim, wait, check }) => {
  await wait(420);
  const horse = (id) => dim.getEntities({ tags: [`ranch_${id}`] })[0], near = (e) => Math.hypot(e.location.x - player.location.x, e.location.z - player.location.z);
  for (const id of ["epona", "white", "black", "cream", "grey", "brown"]) check(`${id} is there, tame and saddled`, horse(id)?.getComponent("is_tamed") && horse(id).getComponent("is_saddled"));
  check("ten cows", dim.getEntities({ type: "minecraft:cow", tags: ["ranch"] }).length === 10);
  const epona = horse("epona"); if (!epona) return;
  epona.teleport({ x: 175.5, y: 65, z: 13.5 }); await wait(5); player.teleport({ x: 148.5, y: 65, z: 11.5 }); await wait(5);
  check("the song button can be pressed", player.interactWithBlock({ x: 148, y: 66, z: 13 })); await wait(100); check("the song brings Epona", near(epona) < 6, `${near(epona).toFixed(1)} blocks away`);
  epona.teleport({ x: player.location.x + 1.5, y: 65, z: player.location.z }); await wait(5); player.interactWithEntity(epona); await wait(10);
  check("Epona can be ridden", player.getComponent("riding")?.entityRidingOn?.id === epona.id);
};
