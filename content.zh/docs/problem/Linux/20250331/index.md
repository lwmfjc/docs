---
title: 平板安装linuxDeploy的问题简记
description: 平板安装linuxDeploy的问题简记
categories:
  - 学习
tags: 
date: 2025-03-31T23:43:10+08:00
lastmod: 2025-03-31T23:43:10+08:00
cssAttach:
  - book01
cssclasses:
  - book01
---
# 关于系统服务
```shell
ly@tabs8:~$ ls -l /etc/systemd/system/sshd.service
lrwxrwxrwx. 1 root root 31 Apr  3 14:16 /etc/systemd/system/sshd.service（用户自定义service存放地址） -> /lib/systemd/system/ssh.service（系统安装软件后的service存放地址）

但是sudo service hello status，chroot容器中查找的只是/etc/init.d/这个路径下的hello（不查找/etc/systemd和lib/systemd中的），但是如果使用systemctl disable hello，则/etc/init.d中的hello服务不会被运行，并且会删除/etc/systemd/system/multi-user.target.wants文件夹下的软连接。如果systemctl enable hello，则会在/etc/systemd/system/multi-user.target.wants文件夹下生成一个软连接。
执行完/etc/init.d/hello就不会再操作其他东西了(hello.service没有用)
```
建议linuxdeploy的自动化开启Sysv模式，然后在/etc/init.d/里头编写脚本就可以*了，如果要开机启*动，`使用systemc`tl enable xxx即可。

## 问题1
chroot容器中，sudo systemctl enable hello.service后，开机启动时并没有执行。但是如果服务名hello在/etc/init.d/文件中存在对应名的SysV Init 脚本，就会执行，这是为什么呢  

> 在普通 chroot 中，SysV Init 脚本能执行是因为其不依赖 PID 1 管理器，而 systemd 服务需要完整的初始化环境。若需 systemd 功能，应优先使用 systemd-nspawn。
## 问题2 ★
chroot容器中，默认情况下，系统启动时会执行/etc/init.d/hello脚本（SysV Init 脚本），但是如果sudo systemctl disable hello.service后，开机启动时就不会执行了，这是为什么呢

 ```shell
  Debian 12（即使使用 systemd）默认保留了 SysV Init 兼容性，通过systemd-sysv-generator 工具动态生成 .service 文件来管理 /etc/init.d/ 中的脚本。当执行 systemctl disable hello.service 时：①删除符号链接：会移除 /etc/systemd/system/<target>.wants/ 中指向自动生成的 hello.service 的符号链接（如 multi-user.target.wants/hello.service）。②禁用服务：即使 /etc/init.d/hello 存在，systemd 也不会在开机时触发其执行，因为兼容层已被禁用。
```

## systemctl enable
```shell
ly@tabs8:~$ sudo systemctl disable ssh
Synchronizing state of ssh.service with SysV service script with /lib/systemd/systemd-sysv-install.
Executing: /lib/systemd/systemd-sysv-install disable ssh
Removed "/etc/systemd/system/multi-user.target.wants/ssh.service".
Removed "/etc/systemd/system/sshd.service".
#==== ==== ==== ==== ==== ==== ==== ==== =
ly@tabs8:~$ ls -l /etc/systemd/system/multi-user.target.wants | grep ssh
ly@tabs8:~$ ls -l /etc/systemd/system/ | grep ssh
#==== ==== ==== ==== 开机自启动==== ==== 
ly@tabs8:~$ sudo systemctl enable ssh
Synchronizing state of ssh.service with SysV service script with /lib/systemd/systemd-sysv-install.
Executing: /lib/systemd/systemd-sysv-install enable ssh
#创建了两个符号链接
#保证兼容性，十几年前一直是用sshd
Created symlink /etc/systemd/system/sshd.service → /lib/systemd/system/ssh.service.
#multi-user.target.wants下: 开机自启动
Created symlink /etc/systemd/system/multi-user.target.wants/ssh.service → /lib/systemd/system/ssh.service.
#开机自启动其实是直接链接到系统（软件）自己的service
ly@tabs8:~$ ls -l /etc/systemd/system/multi-user.target.wants | grep ssh
lrwxrwxrwx. 1 root root 31 Apr  3 15:05 ssh.service -> /lib/systemd/system/ssh.service
ly@tabs8:~$ ls -l /etc/systemd/system/ | grep ssh
lrwxrwxrwx. 1 root root   31 Apr  3 15:05 sshd.service -> /lib/systemd/system/ssh.service

#==== 总的来说，我只要在/etc/systemd/system/下创建自己的服务S，然后systemctl enable S即可
```

## service编写(这里没用上)
```shell
vim /etc/systemd/system/vncser

[Unit]
Description=TigerVncService  # 服务描述
After=network.target          # 定义启动顺序（在网络就绪后启动）

[Service]
Type=simple                  # 服务类型（simple/forking/oneshot等）
ExecStart=/usr/local/bin/tigervnc.sh    # 启动命令（绝对路径）
Restart=on-failure           # 失败时自动重启
User=ly                  # 运行用户（可选）
#Group=nogroup                # 运行组（可选）
#WorkingDirectory=/path/to    # 工作目录（可选）

[Install]
WantedBy=multi-user.target   # 定义服务所属的“目标”（开机自启）
```

# 一些命令暂记
```shell
#镜像下载 https://mirrors-i.tuna.tsinghua.edu.cn/lxc-images/images/debian/bookworm/arm64/
#发行版 [rootfs.tar]
#源地址 ${EXTERNAL_STORAGE}/linuxdeploy/bookworm.tar.xz

#==== =!!!!安装类型[ 目录]会有一些问题，比如ssh提示权限过高，不太懂..==== ===
#安装路径[ ${ENV_DIR}/rootfs/bookworm ] --> [ /data/data/ru.meefik.linuxdeploy/files/rootfs/bookworm ]----安装类型[ 目录]
#安装路径[ /data/media/0/linuxdeploy/bookworm ]----安装类型[ 目录] 
#建议放镜像
#安装路径{EXTERNAL_STORAGE}/linuxdeploy/bookworm.img----安装类型[ 镜像文件]

#用户名--用户密码--特权用户--本地化--DNS--networktrigger--powertrigger--随便弃用
#(弃用)初始化-启用-run-parts--路径/etc/rc.local--初始用户root
#!!!!初始化我这里使用sysv，通过systemctl enable ssh可以让ssh开机自启动，但是systemctl start ssh不能使用，需要用service ssh start替代
#挂载目录--挂载点--source使用/data/media/0 （data开头的，android14中其他的好像都不行不知道为什么，给ly加了 aid_media_rw  这个组权限） sudo usermod -aG  aid_media_rw username
#其他都不需要

#设置 telnet守护模式打开
```
## 挂载目录说明
为了统一，可以用`/mnt/pass_through/0/emulated/0/(内置存储卡)` 以及`/mnt/pass_through/0/822C-9525/`(外置存储卡)
### 外置存储卡
```shell
✔ /mnt/pass_through/0/822C-9525/000Ly1-->tabs8-outsd

✔ /mnt/media_rw/822C-9525/000Ly1-->tabs8-2 (这个路径下只有外置存储卡822C-9525)

==== ==== ==== ==== 以下路径挂载到linuxdeploy系统后，用普通用户没法查看编辑(root可以)==== ==== ==== ==== ==== ==== 
/mnt/androidwritable/0/822C-9525/000Ly1
/mnt/installer/0/822C-9525/000Ly1
/mnt/user/0/822C-9525/000Ly1
```
### 内置存储卡
```shell
:/mnt/pass_through/0 # ls -l
total 131
drwxrwx--- root     media_rw   822C-9525(外置存储)
drwxrwx--- media_rw media_rw  emulated(内置存储)
drwx--x--- root     media_rw    self(内置存储)

✔ /mnt/pass_through/0/emulated/0/000Ly-->tabs8-insd #这条路径映射后debian系统普通用户可用
/mnt/pass_through/0/self/primary/000Ly #这条路径映射后debian系统普通用户不可用

#==== ==== ==== ==== ==== ==== ==== ==== ==== =
/data/media/0 #这个路径也可以供给普通用户挂载用
```
# 镜像相关
扩容和缩容最好都是关了镜像系统再操作，否则需要到`扩容后df未正确显示容量`这步骤再操作一次
### 镜像扩容(termux上)
```shell
#查看当前容量 
#假设文件实际686M(du -h bookworm.img）
#文件系统认为的大小
#dumpe2fs -h bookworm.img | grep -E "Block count|Block size" 
#786432
expr 786432 \* 4 / 1024 / 1024 = 3 (G)
#ls -lh bookworm.img也是3G，容器大小

#1. 现在通过命令扩容容器到5G
#①.追加2G
#dd if=/dev/zero bs=1M count=2048 >> bookworm.img #不要用这个，会导致实际容量变大（686->5G）
#②.覆盖原有
dd if=/dev/zero of=bookworm.img bs=1M count=5120  # 新建5GB文件（覆盖原有）
#③.直接扩容到5G
dd if=/dev/zero of=bookworm.img bs=1M count=0 seek=5120  # （即文件逻辑大小=5120×1MB=5GB），但不占用物理空间
truncate -s 5G bookworm.img  # 直接设置容器为5GB

#2.强制检查文件系统 bookworm.img 这个 ext2/ext3/ext4 文件系统镜像的完整性
e2fsck -f bookworm.img
#e2fsck -fy bookworm.img(自动修复，就不需要步骤3了)

du -h bookworm.img #686M 查看当前文件实际大小

#查看物理设备大小(逻辑大小) (文件系统的底层容器)
ls -lh bookworm.img #5G 
#查看文件系统大小(文件系统认为自己可用的空间)
dumpe2fs -h bookworm.img | grep -E "Block count|Block size"  
#Block count:              786432 
#Block size:               4096
#expr 786432 \* 4 / 1024 / 1024 = 3 (G)

#3.调整文件系统
# 让文件系统认为是5G（自动填满），
# 自动填满不能增对dd的两条命令，dd只能用精确填满
resize2fs bookworm.img 
#精确填满，这个命令会把dd if=/dev/zero bs=1M count=2048 >> bookworm.img新增的空数据清掉
#resize2fs bookworm.img 5G 
#resize2fs 1.47.2 (1-Jan-2025)
#The filesystem is already 3932160 (4k) blocks long.  Nothing to do!

dumpe2fs -h bookworm.img | grep -E "Block count|Block size" 
#Block count:              1310720
#Block size:               4096
#expr 1310720 \* 4 / 1024 / 1024 = 5 (G)
#==== ==== ==== ==== 扩容成功==== ==== ==== 
```
### 镜像缩容(termux上)
```shell
# 1. 检查文件系统
e2fsck -f bookworm.img

# 2. 查看当前已用空间（确保目标值≥已用空间）
du -h bookworm.img

# 3. 缩小文件系统（例如缩到15GB）
resize2fs bookworm.img 15G 

# 4. 再次检查
e2fsck -f bookworm.img

# 5. 缩小镜像文件容器
truncate -s 15G bookworm.img
```
### 错误修复
```shell
The filesystem size (according to the superblock) is 10485760 blocks (约 40GB，假设块大小=4KB)
The physical size of the device is 2621440 blocks
#==== ==== ==== ===文件系统40G，但物理大小只有10G
#只要把文件系统大小和物理大小统一即可(扩容或者缩容都可以)
e2fsck -f bookworm.img后提示
e2fsck: Attempt to read block from filesystem resulted in short read while trying to open bookworm.img
#这个也是一样的原因
```
### 系统碎片整理
```shell
sudo e4defrag / 
```
### 扩容后df未正确显示容量
```shell
#针对部分情况导致扩容容量没有直接分进分区的
df -hT /
#Filesystem        Type  Size  Used Avail Use% Mounted on
#/dev/block/loop49 ext4  4.8G  554M  4.3G  12% /
sudo resize2fs /dev/block/loop49

```
# 初始
``` shell
#rm -rf /data/media/0/linuxdeploy/bookworm 
telnet 192.168.1.106 5023
su
/data/user/0/ru.meefik.linuxdeploy/files/bin/linuxdeploy shell -u root
#修改默认密码
passwd
#修改hostname
# !!echo 'tabs8-ld' > /proc/sys/kernel/hostname #会直接影响安卓系统，不要用!!! 
#修改hostname
hostname tabs8-ld
echo 'tabs8-ld' > /etc/hostname 
vim /etc/hosts #在第二行的localhostname后面添加 tabs8-ld
```
# 安装证书并重启
```shell
#修复dns
rm /etc/resolv.conf
touch /etc/resolv.conf && chmod 755 /etc/resolv.conf
#重启
#重新连接
telnet 192.168.1.106 5023
su
/data/user/0/ru.meefik.linuxdeploy/files/bin/linuxdeploy shell -u root
#更新证书
#apt update
apt install -y ca-certificates
```

# 修改源（debian-bookworm）
``` shell
cp -i /etc/apt/sources.list /etc/apt/sources.list.bak
vim /etc/apt/sources.list
#清华源
# 默认注释了源码镜像以提高 apt update 速度，如有需要可自行取消注释
deb https://mirrors.tuna.tsinghua.edu.cn/debian/ bookworm main contrib non-free non-free-firmware
# deb-src https://mirrors.tuna.tsinghua.edu.cn/debian/ bookworm main contrib non-free non-free-firmware

deb https://mirrors.tuna.tsinghua.edu.cn/debian/ bookworm-updates main contrib non-free non-free-firmware
# deb-src https://mirrors.tuna.tsinghua.edu.cn/debian/ bookworm-updates main contrib non-free non-free-firmware

deb https://mirrors.tuna.tsinghua.edu.cn/debian/ bookworm-backports main contrib non-free non-free-firmware
# deb-src https://mirrors.tuna.tsinghua.edu.cn/debian/ bookworm-backports main contrib non-free non-free-firmware

# 以下安全更新软件源包含了官方源与镜像站配置，如有需要可自行修改注释切换
deb https://mirrors.tuna.tsinghua.edu.cn/debian-security bookworm-security main contrib non-free non-free-firmware
# deb-src https://mirrors.tuna.tsinghua.edu.cn/debian-security bookworm-security main contrib non-free non-free-firmware

#==== ==== ===或者阿里云源== ==== ==== ==== ==== = 

deb https://mirrors.aliyun.com/debian/ bookworm main contrib non-free non-free-firmware
#deb-src https://mirrors.aliyun.com/debian/ bookworm main contrib non-free non-free-firmware

deb https://mirrors.aliyun.com/debian/ bookworm-updates main contrib non-free non-free-firmware
#deb-src https://mirrors.aliyun.com/debian/ bookworm-updates main contrib non-free non-free-firmware

deb https://mirrors.aliyun.com/debian/ bookworm-backports main contrib non-free non-free-firmware
#deb-src https://mirrors.aliyun.com/debian/ bookworm-backports main contrib non-free non-free-firmware

deb https://mirrors.aliyun.com/debian-security/ bookworm-security main contrib non-free non-free-firmware
#deb-src https://mirrors.aliyun.com/debian-security/ bookworm-security main contrib non-free non-free-firmware
```
修改源（ubuntu）
```shell
cp -i /etc/apt/sources.list /etc/apt/sources.list.bak
vim /etc/apt/sources.list
# 默认注释了源码镜像以提高 apt update 速度，如有需要可自行取消注释
deb https://mirrors.tuna.tsinghua.edu.cn/ubuntu-ports/ noble main restricted universe multiverse
# deb-src https://mirrors.tuna.tsinghua.edu.cn/ubuntu-ports/ noble main restricted universe multiverse
deb https://mirrors.tuna.tsinghua.edu.cn/ubuntu-ports/ noble-updates main restricted universe multiverse
# deb-src https://mirrors.tuna.tsinghua.edu.cn/ubuntu-ports/ noble-updates main restricted universe multiverse
deb https://mirrors.tuna.tsinghua.edu.cn/ubuntu-ports/ noble-backports main restricted universe multiverse
# deb-src https://mirrors.tuna.tsinghua.edu.cn/ubuntu-ports/ noble-backports main restricted universe multiverse

# 以下安全更新软件源包含了官方源与镜像站配置，如有需要可自行修改注释切换
deb http://mirrors.tuna.tsinghua.edu.cn/ubuntu-ports/ noble-security main restricted universe multiverse
# deb-src http://mirrors.tuna.tsinghua.edu.cn/ubuntu-ports/ noble-security main restricted universe multiverse

# 预发布软件源，不建议启用
# deb https://mirrors.tuna.tsinghua.edu.cn/ubuntu-ports/ noble-proposed main restricted universe multiverse
# # deb-src https://mirrors.tuna.tsinghua.edu.cn/ubuntu-ports/ noble-proposed main restricted universe multiverse
```

run-parts(指定/etc/rc.local或目录)  

SysV Init(/etc/init.d中存放服务管理脚本，推荐⭐)  

systemd(systemctl现代化,chroot中不可用)  
# ssh
```shell
#更新
sudo apt update 
sudo apt upgrade -y
#/data/user/0/ru.meefik.linuxdeploy/files/bin/linuxdeploy shell -u root

#手动安装ssh
sudo apt install openssh-server -y

vim /etc/ssh/sshd_config #Port修改为9022
#/etc/init.d/ssh restart
sudo service ssh restart

#不用默认用户，新增一个用户
sudo useradd -d /home/ly -s /bin/bash -m ly 

#将ly加入soduer组
sudo usermod -aG sudo ly && sudo usermod -aG  aid_media_rw ly #读取挂载目录的权限
su - ly -c 'touch /home/ly/.Xauthority'
passwd ly #设置密码

 ```
 # 桌面
```shell
#sudo apt install tasksel -y
#su
sudo apt install dbus-x11 -y ##必装
sudo apt install xfce4-terminal -y #终端安装(debian12)


#tasksel #建议xfce
#sudo apt install task-xfce-desktop -y #1. 最完整
#sudo apt install xfce4 xfce4-goodies #2. 包括一些组件
sudo apt install  xfce4 -y #3. 最精简 (debian12)
#sudo apt install ubuntu-desktop -y #桌面（ubuntu24？？？好像会导致系统启动失败，弃用)

#安装后重启
#systemctl get-default
#graphical.target
```
# tigervnc
## 安装设置密码
```shell
sudo apt install tigervnc-standalone-server -y
#tigervnc-common tightvncserver -y
su - ly
vncpasswd
#vncserver连接
#vncserver -localhost no 
#vncserver -list
#vncserver -kill :1
```
## 配置启动及环境变量
```shell
mkdir -p /home/ly/.vnc/
su ly
vim ~/.vnc/xstartup
#-------------content-start-------
#!/bin/bash
unset SESSION_MANAGER
unset DBUS_SESSION_BUS_ADDRESS
[ -x /etc/vnc/xstartup ] && exec /etc/vnc/xstartup
[ -r $HOME/.Xresources ] && xrdb $HOME/.Xresources
source ~/.profile #重新export环境变量
vncconfig -nowin & #完全后台运行(必须)
#vncconfig -iconic & #启动后最小化(默认)
startxfce4
#-------------content-end-------
#添加权限
chmod +x ~/.vnc/xstartup
```
## ui相关参数说明
影响ui的三个要素：分辨率(~/.vnc/config)，dpi(~/.vnc/config)以及缩放(~/.profile)
- 推荐配置1：`geometry=2560x1600,dpi=136,缩放2x`，字体（24）,播放视频会卡
- 推荐配置2：`geometry=1280x800,dpi=144,缩放1x`，字体10（不变），解决视频播放问题----知识系统不全，目前不知道什么原因，两个配置cpu都是超了200%的，都是软解
### 环境变量添加(弃用)
```shell
vim ~/.profile
#qt缩放
export QT_SCALE_FACTOR=2 #应用设置界面缩放,1.5无效
#export QT_AUTO_SCREEN_SCALE_FACTOR=2 #系统缩放，貌似没用(弃用)
#gtk3缩放
export GDK_SCALE=2 #系统缩放,只能是1,2,4之类.1.5无效
#export GDK_DPI_SCALE=1.5 #dpi设置,改成直接在~/.vnc/config设置值
```
### 配置参数
``` shell
vim ~/.vnc/config
#ls /usr/share/xsessions
#session=xfce
#session=lightdm-xsession
#geometry=1280×720，1920x1080，2560x1440，3840×2160
#geometry=2560x1600
geometry=1280x800
#dpi=72,96,120(1080),144(2k),192
#136对眼睛好，120界面和电脑比较匹配
#建议136，浏览器设置缩放75%
#gui--setting-appearance--fonts--dpi(去掉勾选后这里才有效)
#gui--setting-window scaling 1x(默认不改动)
#dpi=136
dpi=144
localhost=no
#完全静默后台
#vncconfig=nowin
#iconic，最小化(任务栏中)
#vncconfig=iconic 
alwaysshared
```
## 配置用户端口
``` shell
sudo vim /etc/tigervnc/vncserver.users
:1=ly
#:2=root
```
## 弃用但记录一下
``` shell
#sudo systemctl enable tigervncserver@:1.service
#Created symlink /etc/systemd/system/multi-user.target.wants/tigervncserver@:1.service → /lib/systemd/system/tigervncserver@.service.
#==== ==1. Sysv模式下，@不能用。所以应该修改连接名
#==== ==2. 但是在Sysv模式下，/etc/systemd/system没办法触发，改了也没用改为在/etc/init.d/下写脚本hello，然后以脚本名hello作为服务名启动服务 sudo systemctl enable hello

#重新建立软连接
#sudo ln -sf /lib/systemd/system/tigervnc.service /etc/systemd/system/multi-user.target.wants/tigervnc.service

 #查看vncserver列表
vncserver -list
#vncserver -kill :1
```
## 清理数据脚本
```shell
sudo vim /etc/init.d/.vncserver-clean.sh 
#!/bin/bash
#
ids=$(vncserver -list | awk '{if (NR>4)print $1}')
for id in $ids;
do
   #id=${id/:/}
   #echo $id
   vncserver -kill :$id
done

for (( i=0; i<=10; i++ )); do
    #file1="$HOME/.vnc/localhost:590$i.log"
    #file2="$HOME/.vnc/localhost:590$i.pid"
    file1="$HOME/.vnc/localhost:$i.log"
    file2="$HOME/.vnc/localhost:$i.pid"
    file3="/tmp/.X$i-lock"
    file4="/tmp/.X11-unix/X$i"
    file5="/run/tigervncsession-:$i.pid"

    if [[ -f "$file1" ]]; then
        rm -rf "$file1"
    fi
    
    if [[ -f "$file2" ]]; then
        rm -rf "$file2"
    fi
    
    if [[ -f "$file3" ]]; then
        rm -rf "$file3"
    fi
    if [[ -f "$file4" || -S "$file4" ]]; then
        #echo "$file4"
        rm -rf "$file4"
    fi
    if [[ -f "$file5" ]];then 
	rm -rf "$file5"
    fi
done
sudo chmod +x /etc/init.d/.vncserver-clean.sh 
```
## 启动服务脚本
```shell
sudo vim /etc/init.d/vncserver 
#!/bin/bash
### BEGIN INIT INFO
# Provides:          tigervnc
# Required-Start:    $network $local_fs $remote_fs
# Required-Stop:     $network $local_fs $remote_fs
# Default-Start:     3 4 5
# Default-Stop:      0 1 2 6
# Short-Description: TigerVNC server (SysV init script)
# Description:       Starts TigerVNC server per-instance (e.g., tigervnc :1)
### END INIT INFO

# 配置变量（根据实际路径调整）
VNC_EXEC="/usr/libexec/tigervncsession-start"
VNC_INSTANCE=":1"  # 默认实例，可通过命令行参数覆盖
PIDFILE="/run/tigervncsession-${VNC_INSTANCE}.pid"
CLEANFILE='/root/bin/vncserver-clean'
SELINUX_CONTEXT="system_u:system_r:vnc_session_t:s0"
MY_PROCESS_NAME='/usr/bin/Xtigervnc'

# 检查 root 权限
check_root() {
    if [ "$(id -u)" != "0" ]; then
        echo "Error: This script must be run as root." >&2
        exit 1
    fi
}

# 设置 SELinux 上下文
set_selinux_context() {
    if command -v runcon >/dev/null && [ -n "$SELINUX_CONTEXT" ]; then
        runcon -u system_u -r system_r -t vnc_session_t -- "$@"
    else
        "$@"
    fi
}

# 启动服务
start() {
    #sudo bash "$CLEANFILE"
    sudo bash /etc/init.d/.vncserver-clean.sh 
    check_root
    if [ -e "$PIDFILE" ]; then
        echo "Error: PID file $PIDFILE already exists. Is the server already running?" >&2
        return 1
    fi

    echo "Starting TigerVNC server (instance: $VNC_INSTANCE)..."
    #set_selinux_context
    sudo "$VNC_EXEC" "$VNC_INSTANCE" # &
    sleep 1
    #echo "$VNC_EXEC"
    #echo "$VNC_INSTANCE"
    #PID=$!
    #MY_PROCESS_NAME='/usr/bin/Xtigervnc'
    #echo $MY_PROCESS_NAME
    PID=$(pgrep -f "$MY_PROCESS_NAME")
    #echo "$PID"
    echo $PID > "$PIDFILE"
    sleep 1  # 等待进程稳定

    if ! kill -0 $PID 2>/dev/null; then
        echo "Error: Failed to start TigerVNC server." >&2
        rm -f "$PIDFILE"
        return 1
    fi
    echo "Started with PID $PID."
}

# 停止服务
stop() {
    check_root
    if [ ! -e "$PIDFILE" ]; then
        echo "Error: PID file $PIDFILE not found. Is the server running?" >&2
        return 1
    fi

    PID=$(cat "$PIDFILE")
    echo "Stopping TigerVNC server (PID: $PID)..."
    kill -TERM "$PID" 2>/dev/null || true
    sleep 1

    if kill -0 "$PID" 2>/dev/null; then
        echo "Warning: Process did not exit gracefully. Force killing..."
        kill -KILL "$PID" 2>/dev/null || true
    fi

    rm -f "$PIDFILE"
    #sudo bash "$CLEANFILE"
    echo "Stopped."
    sudo bash /etc/init.d/.vncserver-clean.sh 
}

# 重启服务
restart() {
    stop
    sleep 1
    start
}

# 查看状态
status() {
    if [ ! -e "$PIDFILE" ]; then
        echo "TigerVNC server (instance: $VNC_INSTANCE) is not running."
        return 3  # LSB 标准: 服务未运行
    fi

    PID=$(cat "$PIDFILE")
    if kill -0 "$PID" 2>/dev/null; then
        echo "TigerVNC server (instance: $VNC_INSTANCE) is running with PID $PID."
        return 0  # LSB 标准: 服务运行中
    else
        echo "TigerVNC server (instance: $VNC_INSTANCE) PID file exists but process is dead."
        return 1  # LSB 标准: 服务异常
    fi
}

# 处理命令行参数
case "$1" in
    start)
        start
        ;;
    stop)
        stop
        ;;
    restart)
        restart
        ;;
    status)
        status
        ;;
    *)
        echo "Usage: $0 {start|stop|restart|status} [INSTANCE]"
        echo "Example: $0 start :1"
        exit 1
        ;;
esac

exit 0
sudo chmod +x /etc/init.d/vncserver 
sudo systemctl enable vncserver
sudo service vncserver restart
```

# 应用处理
## 语言
### 安装中文字体
```shell
#google免费字体
#sudo apt install fonts-noto-cjk  

sudo apt install proxychains wget -y
sudo vim /etc/proxychains.conf 
#添加socks5 127.0.0.1 10808
#注释socks4所在行
#注释proxy_dns #出问题可以考虑注释这行
##strict_chain #还出问题可以考虑注释这行，排列组合4种情况的注释

#霞鹭文楷
proxychains wget https://github.com/lxgw/LxgwWenKai/releases/download/v1.511/LXGWWenKaiMono-Medium.ttf
sudo mkdir -p /usr/share/fonts/LxgwWenKai
sudo cp LXGWWenKaiMono-*.ttf /usr/share/fonts/LxgwWenKai/
sudo chmod 644 /usr/share/fonts/LxgwWenKai/*
sudo fc-cache -fv

#==== ==== 手动安装的字体卸载==== ==== ==== 
sudo rm -rf /usr/share/fonts/LxgwWenKai/
sudo fc-cache -fv

fc-list | grep "LXGW WenKai" 
```
### 配置语言
```shell
#sudo apt remove locales -y && sudo apt purge locales -y && sudo apt autoremove
#sudo apt install locales -y
sudo dpkg-reconfigure locales
#②. 选择语言编码 zh相关, 第二个环境选中文

#!!③.配置当前用户默认语言 #!!这步骤不要
#nano ~/.bashrc
#在.bashrc最后添加一行
#export LANG=zh_CN.UTF-8
```
### 安装中文输入法
``` shell
#sudo apt install fcitx5 fcitx5-chinese-addons fcitx5-frontend-gtk4 fcitx5-frontend-gtk3 fcitx5-frontend-gtk2  fcitx5-frontend-qt5 
sudo apt install fcitx5 fcitx5-chinese-addons -y
#sudo apt install fcitx5-pinyin  # Fcitx5 拼音

#修改XTerm字体大小
#Ctrl+鼠标Right Click。

im-config #配置使用fcitx5 
fcitx5-configtool #取消勾选Only show current language配置中文输入法即可
#附加组件-经典用户界面--这里可以修改字体及大小---推荐24
#fcitx5自动开启
mkdir -p ~/.config/autostart && cp /usr/share/applications/org.fcitx.Fcitx5.desktop ~/.config/autostart

#==== ==== ==== ===弃用== ==== ==== ==== ==== ==
#==== ==让终端显示英文== ==== ==== ==== ==== 
echo 'export LC_MESSAGES=en_US.UTF-8' >> ~/.bashrc
#zh_CN.UTF-8 中文
source ~/.bashrc  # 立即生效

#环境变量追加
vim ~/.profile
#输入法环境变量
export GTK_IM_MODULE=fcitx5
export QT_IM_MODULE=fcitx5
export XMODIFIERS=@im=fcitx5

```

## 内存
```shell
free -h
```
## 浏览器
```shell
#sudo apt install firefox-esr -y
sudo apt install chromium -y
```

## 音频
```shell
#sudo apt remove pulseaudio -y
#sudo apt purge pulseaudio -y
#sudo apt autoremove -y
sudo apt install pulseaudio -y
sudo apt install psmisc -y

vim ~/.vimrc
set nu
sudo vim /etc/pulse/default.pa
#注释115行 load-module module-console-kit 
#运行 pactl list | grep 'Name\|Description' 并标识监视系统音频的模块。看看有没有auto_null.monitor

#==== ==== ==== ==== ==== ==== ===
sudo vim /etc/init.d/pashare 
#!/bin/bash
### BEGIN INIT INFO
# Provides:          tigervnc
# Required-Start:    $network $local_fs $remote_fs
# Required-Stop:     $network $local_fs $remote_fs
# Default-Start:     3 4 5
# Default-Stop:      0 1 2 6
# Short-Description: TigerVNC server (SysV init script)
# Description:       Starts TigerVNC server per-instance (e.g., tigervnc :1)
### END INIT INFO

# 启动服务
start() {
	mkdir -p /home/ly/hello-hahahahah
	stop
	#change to normal user
	su - ly -c 'pulseaudio --start'
	su - ly -c 'pactl load-module module-simple-protocol-tcp rate=44100 format=s16le channels=2 source=auto_null.monitor record=true port=8000'
	echo "Started."
}

# 停止服务
stop() {
	su - ly -c 'pactl unload-module `pactl list | grep tcp -B1 | grep M | sed 's/[^0-9]//g'`'
	su - ly -c 'killall pulseaudio'
	echo "Stopped."
}

# 重启服务
restart() {
	stop
	sleep 1
	start
}

# 查看状态
status() {
	echo "hello-status"
}

# 处理命令行参数
case "$1" in
start)
	start
	;;
stop)
	stop
	;;
restart)
	restart
	;;
status)
	status
	;;
*)
	echo "Usage: $0 {start|stop|restart|status} [INSTANCE]"
	echo "Example: $0 start :1"
	exit 1
	;;
esac

exit 0

sudo chmod +x /etc/init.d/pashare 
sudo systemctl enable pashare
sudo service pashare start
#app：使用SimpleProtocolPlayer，地址127.0.0.1 端口8000
#测试
#sudo service pashare stop
#sudo service pashare start

```
## vscode
```shell
sudo apt install build-essential gdb -y
#c++开发环境安装
sudo apt install wget -y
wget "https://update.code.visualstudio.com/1.81.1/linux-deb-arm64/stable" -O vscode_1.81.1_arm64.deb
sudo apt install ./vscode_1.81.1_arm64.deb -y
#这里遇到了个问题，vscode配合leetcode插件0.18.4。 1.81.1< vscode_version <= 1.97.2没法用"code now"自动生成题目代码功能,nodejs_version 18.9
#目前vscode1.81.1可用
```
## 内存统计
```shell
sudo apt install smem -y
smem -t -k -P "smem"
#t:total k:Kilobytes,千字节。kb,mb,gb  P:Pattern 
```
## 驱动
```shell
#sudo apt install nvidia-driver nvidia-vdpau-driver  # NVIDIA(貌似没用)
```
## onlyoffice(太大，弃用)
```
#==== ==== ==onlyoffice-start== ==== ==== ==== 
#-----安装-------
# 添加 OnlyOffice 的 GPG 密钥
sudo apt-key adv --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys CB2DE8E5
# 添加 OnlyOffice 仓库
echo "deb https://download.onlyoffice.com/repo/debian squeeze main" | sudo tee /etc/apt/sources.list.d/onlyoffice.list
# 更新并安装
sudo apt update
sudo apt install onlyoffice-documentserver

#-----卸载-----
#1. 停止并移除 OnlyOffice 服务
# 停止服务
sudo systemctl stop onlyoffice-documentserver onlyoffice-documentserver-example
sudo systemctl disable onlyoffice-documentserver onlyoffice-documentserver-example
# 移除 systemd 服务（可选）
sudo rm -f /lib/systemd/system/onlyoffice-documentserver*
# 卸载主程序
sudo apt remove --purge onlyoffice-documentserver
#2. 使用 APT 卸载 OnlyOffice
# 删除残留配置和数据
sudo apt autoremove --purge
#3. 删除 OnlyOffice 数据目录
# 删除数据目录（包括数据库、缓存等）
sudo rm -rf /var/www/onlyoffice /var/lib/onlyoffice /etc/onlyoffice
#4. 移除 OnlyOffice 的 APT 仓库（可选）
# 删除仓库列表
sudo rm /etc/apt/sources.list.d/onlyoffice.list
# 删除 GPG 密钥
sudo apt-key del CB2DE8E5
#5. 清理依赖项（可选）
# 检查是否有残留的依赖
sudo apt autoremove
# 清理下载的 deb 缓存
sudo apt clean
#==== ==== ==onlyoffice-end== ==== ==== ==== 
```

## 其他
``` shell
#禁用图形化启动服务
sudo systemctl disable plymouth
#安装火狐
#sudo apt install firefox-esr
sudo apt install chromium -y
#git安装
sudo apt install git -y
#生成密钥并添加到github
git config --global user.name "lwmfjc"
git config --global user.email lwmfjc@gmail.com
ssh-keygen -t RSA -C "lwmfjc@gmail.com"
sudo apt install lrzsz
#.gitignore
#只上传cpp、java文件
*
!*.gitignore
?*.cpp
!*.java
<<<<<<< HEAD
sudo apt install  mousepad ristretto #记事本 图片查看器
#sudo apt install atril #pdf
sudo apt install libreoffice #office软件
sudo apt install xournalpp #pdf编辑器
==== ===
sudo apt install libreoffice libreoffice-l10n-zh-cn # 中文包

>>>>>>> c7bb9f0c34881ac1ce1782e4b88b510fef787d02
```
