{
  description = "Homelab managed with Ansible";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixpkgs-unstable";
  };

  outputs =
    { self, nixpkgs }:
    let
      supportedSystems = [
        "x86_64-linux"
        "aarch64-linux"
        "x86_64-darwin"
        "aarch64-darwin"
      ];
      forAllSystems = nixpkgs.lib.genAttrs supportedSystems;
    in
    {
      devShells = forAllSystems (
        system:
        let
          pkgs = nixpkgs.legacyPackages.${system};
        in
        {
          default = pkgs.mkShell {
            packages = with pkgs; [
              ansible
              ansible-lint
              gitleaks
              kubernetes-helm
              kubectl
              kor
              just
              nodejs
              (python3.withPackages (ps: [ ps.pyyaml ]))
              shellcheck
              uv
              yamllint
            ]
            # Desktop Bitwarden prompt for ansible/vault-password.sh without a terminal.
            ++ pkgs.lib.optionals pkgs.stdenv.isLinux [ pkgs.zenity ];
          };
        }
      );
    };
}
