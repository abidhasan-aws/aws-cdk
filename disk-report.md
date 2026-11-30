# Disk report of the agent environment

Before any build (fresh checkout, no `node_modules`):

```
$ df -h /
Filesystem      Size  Used Avail Use% Mounted on
overlay         8.8G  2.2G  6.2G  27% /
$ df -h /tmp
Filesystem      Size  Used Avail Use% Mounted on
overlay         8.8G  2.2G  6.2G  27% /
$ df -h /workspace
Filesystem      Size  Used Avail Use% Mounted on
overlay         8.8G  2.2G  6.2G  27% /
$ du -sh /workspace
1.4G	/workspace
```

After `yarn install` at the repository root (`yarn` was not on `PATH`; run as `npx yarn@1`):

```
$ df -h /
Filesystem      Size  Used Avail Use% Mounted on
overlay         8.8G  6.0G  2.4G  73% /
$ du -sh /workspace
2.9G	/workspace
```

After building `aws-cdk-lib` (`yarn build` in `packages/aws-cdk-lib` fails until `cdk-build-tools` is compiled, so it was built with `npx lerna run build --scope=aws-cdk-lib --stream`, 15m 4s):

```
$ df -h /
Filesystem      Size  Used Avail Use% Mounted on
overlay         8.8G  6.6G  1.8G  79% /
$ du -sh /workspace
3.4G	/workspace
```
