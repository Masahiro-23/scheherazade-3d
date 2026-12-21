import numpy as np
# reference camera, coordinates in 1400x788 image space
W,H=1400,788; F=1640.; CX=700.; CY=394.
H0=1.52; HOR=320.; VPX=745.
pitch=-np.arctan((CY-HOR)/F)      # negative = looking down
yaw=-np.arctan((VPX-CX)/F)        # camera yaw (left) so avenue is along -Z
def R():
    cp,sp=np.cos(pitch),np.sin(pitch); cy,sy=np.cos(yaw),np.sin(yaw)
    Rx=np.array([[1,0,0],[0,cp,-sp],[0,sp,cp]])
    Ry=np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
    return Ry@Rx   # camera->world
C=np.array([0.,H0,0.])
def ray(u,v):
    d=np.array([u-CX,-(v-CY),-F]); return R()@d
def ground(u,v,y=0.):
    d=ray(u,v); t=(y-C[1])/d[1]; return C+t*d
def proj(P):
    P=np.atleast_2d(P)-C; q=P@R()  # world->camera (R orthonormal)
    return np.stack([CX+F*q[:,0]/-q[:,2], CY-F*q[:,1]/-q[:,2], -q[:,2]],1)
if __name__=='__main__':
    for name,(u,v) in dict(hero=(680,745),zebF_near=(600,610),zebF_far=(600,525),stop=(600,670),
        zebM_near=(800,440),zebM_far=(800,420),zebM_L=(540,430),zebM_R=(1065,430),
        curbL_far=(200,440),curbL_av=(500,410),curbL_av2=(600,365),curbR_av=(960,402),curbR_far=(1400,440),
        nearL_corner=(320,530),nearL_curb=(250,700),nearR=(1300,505),zebL_a=(110,470),zebL_b=(430,450),
        zebR_a=(1180,470),bridge_stairL=(560,350),bridge_stairR=(930,345),taxi=(900,410),pole=(515,400),pole2=(1050,415)).items():
        g=ground(u,v); print(f'{name:14s} ({u},{v}) -> x={g[0]:7.2f} z={g[2]:8.2f}')
