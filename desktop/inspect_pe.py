import pefile, struct

pe = pefile.PE('7zSD.sfx.bak')
print("=== SECTIONS ===")
for s in pe.sections:
    name = s.Name.rstrip(b'\x00').decode(errors='replace')
    print(f"{name:8} VA=0x{s.VirtualAddress:08x} VSize=0x{s.Misc_VirtualSize:08x} RawPtr=0x{s.PointerToRawData:08x} RawSize=0x{s.SizeOfRawData:08x}")

rd = pe.OPTIONAL_HEADER.DATA_DIRECTORY[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_RESOURCE']]
print(f"RESOURCE dir RVA=0x{rd.VirtualAddress:08x} Size=0x{rd.Size:08x}")
print("SizeOfImage=0x%08x" % pe.OPTIONAL_HEADER.SizeOfImage)
print("FileAlignment=0x%x SectionAlignment=0x%x" % (pe.OPTIONAL_HEADER.FileAlignment, pe.OPTIONAL_HEADER.SectionAlignment))
print("total file size:", len(pe.__data__))

RT_ICON = 3
RT_GROUP = 14
def walk():
    for entry in pe.DIRECTORY_ENTRY_RESOURCE.entries:
        tid = entry.id
        if tid not in (RT_ICON, RT_GROUP): continue
        tname = 'RT_ICON' if tid==RT_ICON else 'RT_GROUP_ICON'
        for e2 in entry.directory.entries:
            for e3 in e2.directory.entries:
                d = e3.data.struct
                rva = d.OffsetToData; size = d.Size
                data = pe.get_data(rva, size)
                print(f"{tname} name={e2.id} lang={e3.id} rva=0x{rva:x} size={size} fileoff=0x{pe.get_offset_from_rva(rva):x}")
                if tid==RT_ICON and len(data)>=16:
                    biSize, biW, biH = struct.unpack('<Iii', data[:12])
                    bitcount = struct.unpack('<H', data[14:16])[0]
                    print(f"    biSize={biSize} width={biW} height={biH} (actualH={biH//2}) bitcount={bitcount}")
                if tid==RT_GROUP:
                    res,typ,cnt = struct.unpack('<HHH', data[:6])
                    print(f"    GROUP reserved={res} type={typ} count={cnt}")
                    for i in range(cnt):
                        off=6+i*14
                        bW,bH,bColor,bRes,wPl,wBit,dwBytes,nID = struct.unpack('<BBBBHHIH', data[off:off+14])
                        print(f"      entry{i}: {bW}x{bH} colors={bColor} planes={wPl} bits={wBit} bytes={dwBytes} id={nID}")
walk()
