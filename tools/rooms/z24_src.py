# the older rooms this room takes its surfaces and pieces from: if the game folder no longer holds them (they get new names when they are rebuilt), an older copy of the game is read
import os,rooms
if not all(os.path.exists(rooms.L+'data2/'+f+'.js') for f in rooms.F.values()):
    for d in ('T','K','R2','R1'):
        p=f'/tmp/claude-0/s/455936828217/scratchpad/wt/{d}/'
        if all(os.path.exists(p+'data2/'+f+'.js') for f in rooms.F.values()): rooms.L=p; break
