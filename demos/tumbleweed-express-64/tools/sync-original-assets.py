"""Create web-sized derivatives of the original Unity art; FBX files stay unchanged."""
import argparse, pathlib, shutil, json, subprocess
p=argparse.ArgumentParser(); p.add_argument('source', type=pathlib.Path); args=p.parse_args()
root=args.source/'Code/Assets'; out=pathlib.Path(__file__).resolve().parents[1]/'assets'; out.mkdir(exist_ok=True)
files={
 'engine.fbx':'3D_Source/_Train/Engine/MOD_new_Engine.FBX',
 'freight.fbx':'3D_Source/_Train/FreightCar/MOD_Freight.FBX',
 'caboose.fbx':'3D_Source/_Train/Caboose/MOD_Caboose.FBX',
 'dirigible.fbx':'3D_Source/_Enemies/Dirigible/MOD_DirigibleNew.FBX',
 'speeder.fbx':'3D_Source/_Enemies/Speeder/MOD_Speeder.FBX',
 'terrain.png':'2D_Source/Terrain/TEX_gravel_sand.png',
 'logo.png':'Resources/start_menu/GUI_Title_2.png',
 'board.png':'Resources/BattleMenu/UI_Battle_MainBoard.png',
 'engine-icon.png':'Resources/BattleMenu/UI_Battle_Engine.png',
 'freight-icon.png':'Resources/BattleMenu/UI_Battle_TrainCar.png',
 'caboose-icon.png':'Resources/BattleMenu/UI_Battle_Caboose.png',
 'engineer.png':'Resources/BattleMenu/BattleMenu_EngineerIcon_Reg_Square.png',
 'marshal.png':'Resources/BattleMenu/BattleMenu_MarshalIcon_Glow_Square.png',
 'reticle.png':'Resources/Crosshair/GUI_CrosshairStandard.png',
 'tesla-reticle.png':'Resources/Crosshair/GUI_CrosshairTesla.png',
 'flame-reticle.png':'Resources/Crosshair/GUI_CrosshairFlamethrower.png',
 'cannon.wav':'Resources/_Audio/Enemies/sfxCannonFire.wav',
}
for weapon,title in [('cannon','Cannon'),('flame','Flame'),('tnt','TNT'),('tesla','Tesla')]:
 files[weapon+'.png']='Resources/shop_icons/caboose'+title+'Primary_mini.png'
for folder in ['3D_Source/_Train/Engine/Materials','3D_Source/_Train/FreightCar/Materials','3D_Source/_Train/Caboose/Materials','3D_Source/_Enemies/Dirigible/Materials','3D_Source/_Enemies/Speeder/Materials']:
 for f in (root/folder).iterdir():
  if f.suffix.lower() in ['.png','.tga'] and not any(x in f.stem.lower() for x in ['spec','burn','propeller']) and not f.stem.endswith(('SP','NM')):
   files[f.name]=str(f.relative_to(root))
files={name:path for name,path in files.items() if name not in ['KSpeederCL.tga','TEX_Dirigible_Diffuse.png']}
original_names=set(files)
for name,path in list(files.items()):
 source=root/path
 if source.suffix.lower() in ['.png','.tga']:
  target=pathlib.Path(name).with_suffix('.png').name
  limit=1774 if name=='board.png' else 1060 if name=='logo.png' else 128 if name.endswith('reticle.png') or name in ['cannon.png','flame.png','tnt.png','tesla.png','engineer.png','marshal.png'] else 512
  subprocess.run(['sips','-s','format','png','-Z',str(limit),str(source),'--out',str(out/target)],check=True,stdout=subprocess.DEVNULL)
  if target!=name: del files[name];files[target]=path
 else: shutil.copy2(source,out/name)
# Remove only obsolete outputs from this generator, never source assets.
for name in ['KSpeederCL.tga','SpeederCL.tga','TEX_Dirigible_Diffuse.png','DirigibleCL.tga']:
 (out/name).unlink(missing_ok=True)
(out/'sources.json').write_text(json.dumps(files,indent=2)+'\n')
print('Copied',len(files),'original assets')
